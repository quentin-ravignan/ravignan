// Fichier clients de l'app (collection « crm ») → audience Mailchimp, sans doublon : même email, même fiche.
// Le CRM est la source de vérité : coordonnées, newsletter, groupes et balises partent de la fiche vers Mailchimp.
// De Mailchimp ne remontent que les désinscriptions, les adresses en erreur et les contacts inscrits directement
// dans Mailchimp (formulaire) qui n'ont pas encore de fiche.
// - Toutes les heures (pg_cron) et au bouton « Synchroniser » ; synchro complète par étapes ({ complet: true, offset }) :
//   chaque appel traite une page de contacts et renvoie { suite } tant qu'il en reste (limite de calcul des fonctions).
// - Mailchimp → app : désabonné / adresse en erreur (Newsletter décochée, balise « Désabonné » ou « Email invalide ») ;
//   contact inconnu du CRM : fiche créée. Les groupes de l'audience sont listés dans reglages/mailchimp_sync.
// - App → Mailchimp, seulement avec le consentement (pas d'opposition, accord en Caisse centrale, jamais un désabonné) :
//   · clients des ventes : ajoutés au sous-groupe de la vente (réglé sur la vente, sinon deviné d'après son nom), avec
//     « Nom de la vente ou évènement » et « Date vente / événement » pour un nouveau contact ; à défaut de sous-groupe,
//     la balise « Groupe : … » ;
//   · fiches du CRM : toute fiche modifiée (saisie, fusion, import, vente) est renvoyée telle quelle à Mailchimp ;
//     on le sait grâce à l'empreinte de ce qui a déjà été envoyé (docs mailchimp/empreintes). Une nouvelle fiche
//     n'est inscrite que si sa case Newsletter est cochée (consentement) ; décocher la case désinscrit le contact.
// Secrets : MAILCHIMP_API_KEY (Mailchimp → Profil → Extras → Clés API, de la forme xxxxxxxx-us8) ;
//           MAILCHIMP_LIST_ID facultatif (sinon la première audience du compte).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { crypto as stdCrypto } from "jsr:@std/crypto@1"; // MD5 (identifiant Mailchimp d'un contact)

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reponse = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });
// même clé et même identifiant de fiche que l'app (cleClient / idCrm dans index.html)
const normEmail = (e: unknown) => String(e || "").trim().toLowerCase();
const idCrm = (cle: string) => "c" + [...cle].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7).toString(36) + cle.replace(/[^a-z0-9]/g, "").slice(0, 24);
const normTxt = (s: unknown) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
// sous-groupe Mailchimp deviné d'après le nom de la vente (même règle que mcSousGroupeAuto dans index.html)
const REGLES: [RegExp, string][] = [
  [/guibert|vip ?19|spontini/, "guibert"],
  [/saint jean de luz|st jean de luz|\bsjdl\b/, "saint jean de luz"],
  [/vigneron/, "vignerons"],
  [/noel|marche/, "noel"],
  [/ecole|paroisse|lycee|college/, "ecoles"],
  [/salon|napoleon|ambassade/, "autres salons"],
];
const PAGE = 500, MAX_ENVOIS = 120;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reponse({ erreur: "Méthode non autorisée" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const lireReglage = async (id: string) => (await db.from("docs").select("data").eq("collection", "reglages").eq("id", id).maybeSingle()).data?.data || {};
  const ecrireReglage = async (id: string, d: Record<string, unknown>) => {
    const ex = await lireReglage(id);
    await db.from("docs").upsert({ collection: "reglages", id, data: { ...ex, ...d } });
  };
  const marque = (d: Record<string, unknown>) => ecrireReglage("mailchimp_sync", d);
  try {
    const cle = Deno.env.get("MAILCHIMP_API_KEY") || "";
    const dc = cle.split("-")[1];
    if (!cle || !dc) return reponse({ erreur: "Clé Mailchimp pas encore configurée (secret MAILCHIMP_API_KEY, de la forme …-us8)." }, 503);
    const api = `https://${dc}.api.mailchimp.com/3.0`;
    const entetes = { Authorization: "Basic " + btoa("ravignan:" + cle) };
    const appel = async (chemin: string, methode = "GET", corps?: unknown) => {
      const r = await fetch(api + chemin, { method: methode, headers: { ...entetes, ...(corps ? { "Content-Type": "application/json" } : {}) }, body: corps ? JSON.stringify(corps) : undefined });
      if (r.status === 401 || r.status === 403) throw new Error("Clé Mailchimp refusée.");
      return r;
    };
    const lire = async (chemin: string) => { const r = await appel(chemin); if (!r.ok) throw new Error("Mailchimp a répondu " + r.status); return r.json(); };
    const md5 = async (email: string) => [...new Uint8Array(await stdCrypto.subtle.digest("MD5", new TextEncoder().encode(email)))].map((b) => b.toString(16).padStart(2, "0")).join("");

    const corps = await req.json().catch(() => ({}));
    const complet = !!corps?.complet, offset0 = Math.max(0, Number(corps?.offset) || 0);
    // gestion des groupes depuis l'Administration de l'app : réservée aux administrateurs
    const action = corps?.action === "groupes" ? corps : null;
    if (action) {
      const moi = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
      const { data: admin } = await moi.rpc("est_admin");
      if (admin !== true) return reponse({ erreur: "Réservé aux administrateurs." }, 403);
    }
    const etat = await lireReglage("mailchimp_sync");
    const debut = new Date();
    if (!action && !offset0 && etat.encours && debut.getTime() - Date.parse(etat.encours) < 60_000) return reponse({ ok: true, n: 0, deja: true });
    if (!action) await marque({ encours: debut.toISOString(), erreur: null });

    let liste = Deno.env.get("MAILCHIMP_LIST_ID") || "";
    if (!liste) { const l = await lire("/lists?count=1&fields=lists.id,lists.name"); liste = l.lists?.[0]?.id || ""; }
    if (!liste) throw new Error("Aucune audience sur le compte Mailchimp.");

    // groupes de l'audience (catégories et options)
    const groupes: { id: string; categorie: string; options: { id: string; nom: string; n: number }[] }[] = [];
    const nomInteret = new Map<string, string>(), idInteret = new Map<string, string>();
    const chargerGroupes = async () => {
    groupes.length = 0; nomInteret.clear(); idInteret.clear();
    const cats = await lire(`/lists/${liste}/interest-categories?count=100&fields=categories.id,categories.title`);
    for (const c of cats.categories || []) {
      const it = await lire(`/lists/${liste}/interest-categories/${c.id}/interests?count=100&fields=interests.id,interests.name,interests.subscriber_count`);
      const options = (it.interests || []).map((i: any) => ({ id: i.id, nom: String(i.name || "").trim(), n: Number(i.subscriber_count || 0) }));
      options.forEach((o: any) => { nomInteret.set(o.id, o.nom); if (!idInteret.has(o.nom)) idInteret.set(o.nom, o.id); });
      groupes.push({ id: c.id, categorie: String(c.title || "").trim(), options });
    }
    await marque({ groupes });
    };
    await chargerGroupes();

    // index léger des fiches : email (et adresses rattachées) → id
    const parEmail = new Map<string, string>(), chezMc = new Set<string>();
    for (let de = 0; ; de += 1000) {
      const { data, error } = await db.from("docs").select("id,email:data->>email,autres:data->autresCles,sources:data->sources").eq("collection", "crm").range(de, de + 999);
      if (error) throw error;
      for (const r of (data || []) as any[]) {
        const e = normEmail(r.email); if (e) { parEmail.set(e, r.id); if ((r.sources || []).includes("Mailchimp")) chezMc.add(e); }
        for (const k of (r.autres || []) as string[]) if (String(k).startsWith("e:") && !parEmail.has(k.slice(2))) parEmail.set(k.slice(2), r.id);
      }
      if (!data || data.length < 1000) break;
    }
    const fichesPar = async (ids: string[]) => {
      const m = new Map<string, any>();
      for (let i = 0; i < ids.length; i += 200) {
        const { data, error } = await db.from("docs").select("id,data").eq("collection", "crm").in("id", ids.slice(i, i + 200));
        if (error) throw error;
        for (const r of data || []) m.set(r.id, r.data);
      }
      return m;
    };

    // empreintes de ce qui a été envoyé à Mailchimp, par fiche : { e: email, h: empreinte }
    const { data: empDoc } = await db.from("docs").select("data").eq("collection", "mailchimp").eq("id", "empreintes").maybeSingle();
    const emp: Record<string, { e: string; h: string }> = empDoc?.data?.f || {};
    const premiereFois = !empDoc?.data?.init; // 1re fois : le CRM vient d'être aligné sur Mailchimp, on note seulement l'état de départ
    const hacher = (t: string) => [...t].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7).toString(36) + t.length.toString(36);
    const STATUTS = /^(désabonné|email invalide)$/i;
    const empreinte = (d: any) => hacher(JSON.stringify([normEmail(d.email), d.prenom || "", d.nom || "", d.tel || "", d.adresse || "", d.cp || "", d.ville || "", d.pays || "", !!d.newsletter,
      [...(d.groupesMc || [])].sort(), [...(d.tags || [])].filter((t: string) => !STATUTS.test(t)).sort(), (d.tags || []).some((t: string) => STATUTS.test(t))]));
    const sauverEmpreintes = async (init = false) => { const { error } = await db.from("docs").upsert({ collection: "mailchimp", id: "empreintes", data: { f: emp, init: init || !premiereFois } }, { onConflict: "collection,id" }); if (error) throw error; };

    // ---------- gestion des groupes (Administration) : Mailchimp suit, les fiches et les ventes aussi ----------
    if (action) {
      const op = String(action.op || ""), nom = String(action.nom || "").trim().slice(0, 100);
      const cat = groupes.find((c) => c.id === action.categorie);
      const opt = cat?.options.find((o) => o.id === action.option);
      const base = `/lists/${liste}/interest-categories`;
      const verifier = async (r: Response) => { if (r.ok || r.status === 204) return; const e = await r.json().catch(() => ({})); throw new Error("Mailchimp : " + (e.detail || e.title || r.status)); };
      const doublon = (n: string) => groupes.some((c) => c.options.some((o) => normTxt(o.nom) === normTxt(n)));
      // remplace (ou retire) un nom de groupe sur les fiches et les ventes, sans déclencher de renvoi inutile
      const remplacer = async (ancien: string, nouveau: string | null) => {
        const { data: fiches, error } = await db.from("docs").select("id,data").eq("collection", "crm").filter("data->groupesMc", "cs", JSON.stringify([ancien]));
        if (error) throw error;
        const lot = (fiches || []).map((r: any) => {
          const d = { ...r.data }, enPhase = emp[r.id] && emp[r.id].h === empreinte(d);
          d.groupesMc = [...new Set((d.groupesMc || []).map((g: string) => g === ancien ? nouveau : g).filter(Boolean))];
          if (enPhase) emp[r.id] = { e: normEmail(d.email), h: empreinte(d) }; // Mailchimp fait déjà le changement de son côté
          return { collection: "crm", id: r.id, data: d, updated_at: new Date().toISOString() };
        });
        for (let i = 0; i < lot.length; i += 200) { const { error: e2 } = await db.from("docs").upsert(lot.slice(i, i + 200), { onConflict: "collection,id" }); if (e2) throw e2; }
        const { data: vs } = await db.from("docs").select("id,data").eq("collection", "ventes").eq("data->>mcGroupe", ancien);
        for (const v of vs || []) { const d = { ...v.data }; if (nouveau) d.mcGroupe = nouveau; else delete d.mcGroupe; await db.from("docs").update({ data: d }).eq("collection", "ventes").eq("id", v.id); }
        await sauverEmpreintes();
        return lot.length;
      };
      let fiches = 0;
      if (op === "ajouter-categorie") { if (!nom) throw new Error("Nom manquant."); await verifier(await appel(base, "POST", { title: nom, type: "hidden" })); }
      else if (op === "renommer-categorie") { if (!cat || !nom) throw new Error("Groupe introuvable."); await verifier(await appel(`${base}/${cat.id}`, "PATCH", { title: nom, type: "hidden" })); }
      else if (op === "supprimer-categorie") { if (!cat) throw new Error("Groupe introuvable."); await verifier(await appel(`${base}/${cat.id}`, "DELETE")); for (const o of cat.options) fiches += await remplacer(o.nom, null); }
      else if (op === "ajouter-option") { if (!cat || !nom) throw new Error("Groupe ou nom manquant."); if (doublon(nom)) throw new Error("Ce sous-groupe existe déjà."); await verifier(await appel(`${base}/${cat.id}/interests`, "POST", { name: nom })); }
      else if (op === "renommer-option") { if (!opt || !nom) throw new Error("Sous-groupe introuvable."); if (normTxt(nom) !== normTxt(opt.nom) && doublon(nom)) throw new Error("Ce sous-groupe existe déjà."); await verifier(await appel(`${base}/${cat!.id}/interests/${opt.id}`, "PATCH", { name: nom })); fiches = await remplacer(opt.nom, nom); }
      else if (op === "supprimer-option") { if (!opt) throw new Error("Sous-groupe introuvable."); await verifier(await appel(`${base}/${cat!.id}/interests/${opt.id}`, "DELETE")); fiches = await remplacer(opt.nom, null); }
      else throw new Error("Action inconnue.");
      await chargerGroupes();
      return reponse({ ok: true, groupes, fiches });
    }

    // ---------- Mailchimp → app (désinscriptions, adresses en erreur, nouveaux inscrits) ----------
    const depuis = !complet && etat.dernier ? "&since_last_changed=" + encodeURIComponent(new Date(Date.parse(etat.dernier) - 3_600_000).toISOString()) : "";
    const champs = "members.email_address,members.status,members.merge_fields,members.tags,members.interests,total_items";
    let n = 0, nouveaux = 0, suite: number | null = null, total = 0;
    for (let offset = offset0, pages = 0; ; offset += PAGE, pages++) {
      if (pages >= (complet ? 1 : 4)) { suite = offset; break; }
      const page = await lire(`/lists/${liste}/members?count=${PAGE}&offset=${offset}&fields=${champs}${depuis}`);
      total = Number(page.total_items || 0);
      const membres = (page.members || []).filter((mb: any) => normEmail(mb.email_address));
      const existantes = await fichesPar([...new Set(membres.map((mb: any) => parEmail.get(normEmail(mb.email_address))).filter(Boolean))] as string[]);
      const lot: any[] = [];
      for (const mb of membres) {
        const email = normEmail(mb.email_address);
        const idEx = parEmail.get(email), ex = idEx ? existantes.get(idEx) : null;
        const statut = mb.status === "unsubscribed" ? "Désabonné" : mb.status === "cleaned" ? "Email invalide" : "";
        if (ex) {
          // fiche existante : le CRM fait foi, seuls la désinscription et l'adresse en erreur remontent
          const d = { ...ex };
          const avant = JSON.stringify([d.newsletter, d.tags, d.sources]);
          d.sources = [...new Set([...(d.sources || []), "Mailchimp"])];
          if (statut) { d.newsletter = false; d.tags = [...new Set([...(d.tags || []).filter((t: string) => !STATUTS.test(t)), statut])]; }
          chezMc.add(email);
          if (JSON.stringify([d.newsletter, d.tags, d.sources]) === avant) continue;
          d.maj = new Date().toISOString();
          if (emp[idEx!]) emp[idEx!] = { e: email, h: empreinte(d) }; // déjà conforme à Mailchimp : rien à renvoyer
          lot.push({ collection: "crm", id: idEx, data: d, updated_at: d.maj }); n++;
          continue;
        }
        const d: any = { prenom: "", nom: "", email, tel: "", adresse: "", cp: "", ville: "", pays: "", tags: [], notes: "", sources: [], achats: [], newsletter: false };
        const mf = mb.merge_fields || {};
        const adr = typeof mf.ADDRESS === "object" && mf.ADDRESS ? mf.ADDRESS : {};
        const complete: Record<string, string> = { prenom: mf.FNAME, nom: mf.LNAME, tel: mf.PHONE, adresse: [adr.addr1, adr.addr2].filter(Boolean).join(", "), cp: adr.zip, ville: adr.city, pays: adr.country };
        for (const [k, val] of Object.entries(complete)) if (!d[k] && val) d[k] = String(val);
        d.sources = [...new Set([...(d.sources || []), "Mailchimp"])];
        d.newsletter = mb.status === "subscribed";
        const tags = new Set((d.tags || []).filter((t: string) => t !== "Désabonné" && t !== "Email invalide"));
        (mb.tags || []).forEach((t: any) => t?.name && tags.add(t.name));
        if (statut) tags.add(statut);
        d.tags = [...tags];
        // groupes cochés dans Mailchimp
        d.groupesMc = Object.entries(mb.interests || {}).filter(([, oui]) => oui).map(([id]) => nomInteret.get(id)).filter(Boolean);
        d.maj = new Date().toISOString();
        const id = idEx || idCrm("e:" + email);
        if (!idEx) { nouveaux++; parEmail.set(email, id); }
        chezMc.add(email);
        emp[id] = { e: email, h: empreinte(d) };
        lot.push({ collection: "crm", id, data: d, updated_at: d.maj });
        n++;
      }
      for (let i = 0; i < lot.length; i += 200) {
        const { error } = await db.from("docs").upsert(lot.slice(i, i + 200), { onConflict: "collection,id" });
        if (error) throw error;
      }
      if ((page.members || []).length < PAGE) break;
    }
    if (suite !== null) {
      await sauverEmpreintes();
      await marque({ encours: null, erreur: null, progression: `${Math.min(suite, total)} / ${total}` });
      return reponse({ ok: true, n, nouveaux, suite, total });
    }

    // ---------- app → Mailchimp ----------
    // champs « Nom de la vente ou évènement » et « Date vente / événement »
    const mfs = await lire(`/lists/${liste}/merge-fields?count=100&fields=merge_fields.tag,merge_fields.name,merge_fields.type,merge_fields.options`);
    const champ = (re: RegExp) => (mfs.merge_fields || []).find((f: any) => re.test(normTxt(f.name)));
    const mfNom = champ(/^nom .*vente|^nom .*evenement/), mfDate = champ(/^date .*vente|^date .*evenement/);
    const dateMc = (iso: string) => {
      const [a, m, j] = String(iso || "").slice(0, 10).split("-"); if (!a || !m || !j) return "";
      if (mfDate?.type !== "date" && mfDate?.type !== "birthday") return `${j}/${m}/${a}`;
      return /^mm/i.test(mfDate?.options?.date_format || "") ? `${m}/${j}/${a}` : `${j}/${m}/${a}`;
    };
    const optionPour = (regle: string) => { for (const [nom, id] of idInteret) if (normTxt(nom).includes(regle)) return { nom, id }; return null; };
    const sousGroupe = (v: any) => {
      const choisi = String(v?.mcGroupe || "").trim();
      if (choisi === "-") return null;
      if (choisi && idInteret.has(choisi)) return { nom: choisi, id: idInteret.get(choisi)! };
      const nom = normTxt(v?.nom);
      for (const [re, regle] of REGLES) if (re.test(nom)) return optionPour(regle);
      return null;
    };
    const groupeParDefaut = (nom: string) => { const g = String(nom || "").replace(/\b(19|20)\d\d\b/g, "").replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, "").replace(/\s*[-–·,]\s*$/, "").replace(/\s{2,}/g, " ").trim(); return g ? g[0].toUpperCase() + g.slice(1) : "Vente"; };
    const { data: lesVentes } = await db.from("docs").select("id,data").eq("collection", "ventes");
    const ventes = new Map((lesVentes || []).map((v: any) => [v.id, v.data || {}]));
    const lireCol = async (col: string, sel: string) => { const rows: any[] = []; for (let de = 0; ; de += 1000) { const { data, error } = await db.from("docs").select(sel).eq("collection", col).range(de, de + 999); if (error) throw error; rows.push(...(data || [])); if (!data || data.length < 1000) break; } return rows; };
    const lesTx = await lireCol("transactions", "id,venteId:data->>venteId,source:data->>source,type:data->>type,statut:data->>statut,date:data->>date");
    const lesClients = new Map((await lireCol("clients", "id,email:data->>email,prenom:data->>prenom,nom:data->>nom,anonyme:data->>anonyme,opposition:data->>opposition,consentement:data->>consentement")).map((r) => [r.id, r]));
    const { data: des } = await db.from("desabonnes").select("email");
    const desabonnes = new Set((des || []).map((x: any) => normEmail(x.email)));
    // fiches marquées désabonnées / invalides : jamais réinscrites
    const bloques = new Set<string>();
    {
      const rows = await lireCol("crm", "email:data->>email,tags:data->tags");
      for (const r of rows) if ((r.tags || []).some((x: string) => /désabonn|invalide/i.test(x))) bloques.add(normEmail(r.email));
    }
    type Envoi = { prenom: string; nom: string; interets: Set<string>; tags: Set<string>; vente?: { nom: string; date: string } };
    const aPousser = new Map<string, Envoi>();
    for (const t of lesTx) {
      if (t.source === "site" || t.type === "avoir" || t.statut === "abandonnee") continue;
      const v = ventes.get(t.venteId); if (!v || v.permanente) continue;
      const c = lesClients.get(t.id) || {};
      const email = normEmail(c.email);
      if (!emailOk(email) || c.anonyme === "true" || c.opposition === "true" || c.consentement === "false" || desabonnes.has(email) || bloques.has(email)) continue;
      const p = aPousser.get(email) || { prenom: String(c.prenom || ""), nom: String(c.nom || ""), interets: new Set<string>(), tags: new Set<string>() };
      const sg = sousGroupe(v);
      if (sg) p.interets.add(sg.id); else p.tags.add(("Groupe : " + (String(v.groupe || "").trim() || groupeParDefaut(v.nom))).slice(0, 100));
      const dv = String(v.dateDebut || t.date || "");
      if (!p.vente || dv > p.vente.date) p.vente = { nom: String(v.nom || ""), date: dv };
      aPousser.set(email, p);
    }
    // envois déjà faits (empreinte par contact) : on n'envoie que ce qui a changé
    const envois: Record<string, string> = (await lireReglage("mailchimp_envois")).e || {};
    let envoyes = 0, ajoutes = 0, echecs = 0, restants = 0;
    for (const [email, p] of aPousser) {
      const sig = [...p.interets].sort().join(",") + "|" + [...p.tags].sort().join(",");
      if (envois[email] === sig) continue;
      if (envoyes >= MAX_ENVOIS) { restants++; continue; }
      const dejaChezMc = chezMc.has(email); // connu de Mailchimp : on garde sa provenance d'origine
      const merge: Record<string, string> = { FNAME: p.prenom, LNAME: p.nom };
      if (!dejaChezMc && p.vente) { if (mfNom) merge[mfNom.tag] = p.vente.nom.slice(0, 255); if (mfDate && dateMc(p.vente.date)) merge[mfDate.tag] = dateMc(p.vente.date); }
      const hash = await md5(email);
      const r = await appel(`/lists/${liste}/members/${hash}`, "PUT", {
        email_address: email, status_if_new: "subscribed",
        ...(dejaChezMc ? {} : { merge_fields: merge }),
        ...(p.interets.size ? { interests: Object.fromEntries([...p.interets].map((id) => [id, true])) } : {}),
      });
      if (!r.ok) { echecs++; envoyes++; continue; }
      const res = await r.json();
      if (!dejaChezMc && res.status === "subscribed") ajoutes++;
      if (p.tags.size) await appel(`/lists/${liste}/members/${hash}/tags`, "POST", { tags: [...p.tags].map((name) => ({ name, status: "active" })) });
      envois[email] = sig; envoyes++;
    }
    // fiches du CRM modifiées depuis le dernier envoi (le CRM fait foi)
    let fichesEnvoyees = 0, fichesRestantes = 0;
    {
      const fiches = await lireCol("crm", "id,email:data->>email,prenom:data->>prenom,nom:data->>nom,tel:data->>tel,adresse:data->>adresse,cp:data->>cp,ville:data->>ville,pays:data->>pays,newsletter:data->newsletter,groupesMc:data->groupesMc,tags:data->tags,sources:data->sources");
      for (const f of fiches) {
        const email = normEmail(f.email), h = empreinte(f), deja = emp[f.id];
        if (premiereFois || (deja && deja.h === h)) { emp[f.id] = { e: email, h }; continue; }
        if (!emailOk(email)) { emp[f.id] = { e: email, h }; continue; }
        if (envoyes + fichesEnvoyees >= MAX_ENVOIS) { fichesRestantes++; continue; }
        const bloque = (f.tags || []).some((t: string) => STATUTS.test(t));
        const ancien = deja?.e && deja.e !== email && chezMc.has(deja.e) ? deja.e : "";
        const connu = chezMc.has(email) || !!ancien;
        // nouveau contact : seulement avec son accord (case Newsletter cochée)
        if (!connu && (!f.newsletter || bloque || desabonnes.has(email))) { emp[f.id] = { e: email, h }; continue; }
        const merge: Record<string, unknown> = { FNAME: f.prenom || "", LNAME: f.nom || "" };
        const complet_ = { ...merge, ...(f.tel ? { PHONE: f.tel } : {}), ...(f.adresse && f.ville && f.cp ? { ADDRESS: { addr1: f.adresse, city: f.ville, state: "", zip: f.cp, country: f.pays || "FR" } } : {}) };
        const coches = new Set((f.groupesMc || []).map((g: string) => idInteret.get(g)).filter(Boolean));
        const corpsMc: Record<string, unknown> = {
          email_address: email, status_if_new: "subscribed",
          interests: Object.fromEntries([...nomInteret.keys()].map((id) => [id, coches.has(id)])),
          // case Newsletter : cochée = abonné, décochée = désabonné (sauf adresse en erreur, gérée par Mailchimp)
          ...(connu && !bloque ? { status: f.newsletter ? "subscribed" : "unsubscribed" } : {}),
        };
        const cible = await md5(ancien || email); // email changé dans le CRM : on modifie le contact existant
        let r = await appel(`/lists/${liste}/members/${cible}`, "PUT", { ...corpsMc, merge_fields: complet_ });
        if (r.status === 400) r = await appel(`/lists/${liste}/members/${cible}`, "PUT", { ...corpsMc, merge_fields: merge }); // téléphone ou adresse refusés : on envoie l'essentiel
        fichesEnvoyees++;
        if (!r.ok) { echecs++; console.error("fiche", f.id, r.status, (await r.text()).slice(0, 300)); emp[f.id] = { e: email, h }; continue; }
        await r.json().catch(() => null);
        if (!connu) ajoutes++;
        chezMc.add(email);
        const tags = (f.tags || []).filter((t: string) => !STATUTS.test(t));
        if (tags.length) await appel(`/lists/${liste}/members/${await md5(email)}/tags`, "POST", { tags: tags.map((name: string) => ({ name: String(name).slice(0, 100), status: "active" })) });
        emp[f.id] = { e: email, h };
      }
    }
    await sauverEmpreintes(true);
    await ecrireReglage("mailchimp_envois", { e: envois });
    await marque({ dernier: debut.toISOString(), n, nouveaux, envoyes, ajoutes, echecs, restants, fichesEnvoyees, fichesRestantes, progression: null, encours: null, erreur: null });
    return reponse({ ok: true, n, nouveaux, envoyes, ajoutes, echecs, restants, fichesEnvoyees, fichesRestantes });
  } catch (e) {
    console.error(e);
    const msg = (e as Error).message || "La synchronisation a échoué";
    await marque({ encours: null, erreur: msg });
    return reponse({ erreur: msg }, 500);
  }
});

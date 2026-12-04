// Mot de passe d'un membre, défini par un administrateur (connexion email + mot de passe pour ceux qui n'ont pas Gmail).
// - Réservé aux administrateurs (vérifié avec la session de l'appelant).
// - Seulement pour une adresse de la liste des accès (table membres).
// - Crée le compte de connexion s'il n'existe pas (email confirmé), sinon change son mot de passe.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reponse = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reponse({ erreur: "Méthode non autorisée" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const moi = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: admin } = await moi.rpc("est_admin");
    if (admin !== true) return reponse({ erreur: "Réservé aux administrateurs." }, 403);

    const { email: brut, motDePasse } = await req.json().catch(() => ({}));
    const email = String(brut || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reponse({ erreur: "Email invalide" }, 400);
    if (typeof motDePasse !== "string" || motDePasse.length < 8) return reponse({ erreur: "Le mot de passe doit faire au moins 8 caractères." }, 400);

    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: membre } = await db.from("membres").select("email").eq("email", email).maybeSingle();
    if (!membre) return reponse({ erreur: "Cette adresse n'est pas dans la liste des accès." }, 404);

    // compte de connexion existant ?
    let utilisateur: { id: string } | null = null;
    for (let page = 1; page <= 20 && !utilisateur; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      utilisateur = (data.users || []).find((u) => String(u.email || "").toLowerCase() === email) || null;
      if ((data.users || []).length < 200) break;
    }
    if (utilisateur) {
      const { error } = await db.auth.admin.updateUserById(utilisateur.id, { password: motDePasse, email_confirm: true });
      if (error) throw error;
      return reponse({ ok: true, cree: false });
    }
    const { error } = await db.auth.admin.createUser({ email, password: motDePasse, email_confirm: true });
    if (error) throw error;
    return reponse({ ok: true, cree: true });
  } catch (e) {
    console.error(e);
    return reponse({ erreur: (e as Error).message || "Le mot de passe n'a pas pu être enregistré" }, 500);
  }
});

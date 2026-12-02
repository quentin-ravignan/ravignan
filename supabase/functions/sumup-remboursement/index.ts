// Remboursement SumUp d'un avoir : l'argent retourne sur la carte (ou le téléphone) qui a payé, sans que le client la représente.
// Appelée par l'app quand un membre annule une vente payée en CB (avoir), ou plus tard avec le bouton « Rembourser via SumUp ».
// - Retrouve le paiement SumUp de la transaction d'origine (code SumUp gardé au retour du paiement, sinon par notre identifiant
//   envoyé à SumUp, « foreign-tx-id »), puis demande le remboursement du montant de l'avoir.
// - Jamais deux fois : l'avoir garde la trace du remboursement (champ « remboursementSumUp »).
// Secret : SUMUP_API_KEY (SumUp → Paramètres développeur → Clés API ; clé secrète « sup_sk_… »).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reponse = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const API = "https://api.sumup.com/v0.1/me";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reponse({ erreur: "Méthode non autorisée" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const moi = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: membre } = await moi.rpc("est_membre");
    if (membre !== true) return reponse({ erreur: "Connectez-vous pour rembourser." }, 403);
    const cle = Deno.env.get("SUMUP_API_KEY");
    if (!cle) return reponse({ erreur: "Remboursement SumUp pas encore configuré (secret SUMUP_API_KEY)." }, 503);

    const { avoir } = await req.json().catch(() => ({}));
    if (typeof avoir !== "string") return reponse({ erreur: "Requête incomplète" }, 400);
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: a } = await db.from("docs").select("data").eq("collection", "transactions").eq("id", avoir).maybeSingle();
    if (!a || a.data.type !== "avoir") return reponse({ erreur: "Avoir inconnu" }, 404);
    if (a.data.remboursementSumUp?.statut === "ok") return reponse({ ok: true, deja: true, montant: a.data.remboursementSumUp.montant });
    const { data: o } = await db.from("docs").select("data").eq("collection", "transactions").eq("id", String(a.data.annule || "")).maybeSingle();
    if (!o) return reponse({ erreur: "Vente d'origine introuvable" }, 404);
    if (o.data.paiement !== "CB") return reponse({ erreur: "La vente d'origine n'a pas été payée par carte." }, 409);
    const montant = Math.round(Math.abs(Number(a.data.total || 0)) * 100) / 100;
    if (!(montant > 0)) return reponse({ erreur: "Montant de l'avoir nul" }, 409);

    const entetes = { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" };
    // le paiement SumUp de la vente d'origine
    const code = String(o.data.sumup?.code || "");
    const q = code ? `transaction_code=${encodeURIComponent(code)}` : `foreign_transaction_id=${encodeURIComponent(String(a.data.annule))}`;
    const r1 = await fetch(`${API}/transactions?${q}`, { headers: entetes });
    if (r1.status === 401 || r1.status === 403) return reponse({ erreur: "Clé SumUp refusée (vérifiez SUMUP_API_KEY)." }, 502);
    if (r1.status === 404) return reponse({ erreur: "Paiement introuvable chez SumUp : remboursez-le à la main dans SumUp (Ventes → la transaction → Rembourser)." }, 404);
    if (!r1.ok) return reponse({ erreur: "SumUp a répondu " + r1.status }, 502);
    const p = await r1.json();
    const idSumUp = p.id || p.transaction_id;
    if (!idSumUp) return reponse({ erreur: "Paiement SumUp introuvable" }, 404);
    if (p.status && p.status !== "SUCCESSFUL") return reponse({ erreur: "Le paiement SumUp n'est pas réussi (" + p.status + ")." }, 409);

    // la demande de remboursement
    const r2 = await fetch(`${API}/refund/${encodeURIComponent(idSumUp)}`, { method: "POST", headers: entetes, body: JSON.stringify({ amount: montant }) });
    const corps = await r2.text();
    const trace = { date: new Date().toISOString(), montant, sumup: idSumUp, code: p.transaction_code || code || null };
    if (!r2.ok) {
      let msg = "SumUp a refusé le remboursement (" + r2.status + ")";
      try { const j = JSON.parse(corps); if (j.message) msg += " : " + j.message; } catch (_) { /* réponse non JSON */ }
      await db.from("docs").update({ data: { ...a.data, remboursementSumUp: { ...trace, statut: "erreur", message: msg } } }).eq("collection", "transactions").eq("id", avoir);
      return reponse({ erreur: msg }, 502);
    }
    await db.from("docs").update({ data: { ...a.data, remboursementSumUp: { ...trace, statut: "ok" } }, updated_at: new Date().toISOString() }).eq("collection", "transactions").eq("id", avoir);
    return reponse({ ok: true, montant });
  } catch (e) {
    console.error(e);
    return reponse({ erreur: (e as Error).message || "Le remboursement a échoué" }, 500);
  }
});

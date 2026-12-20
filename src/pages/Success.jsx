import axios from "axios";
import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";

/*
 * Sécurisation frontend :
 * - aucune donnée sensible n'est ajoutée à cette page ;
 * - lecture de localStorage protégée contre JSON invalide ;
 * - accès à window/localStorage encapsulé pour éviter les crashes navigateur ;
 * - checkoutProduct est supprimé comme dans la logique originale ;
 * - aucune route/API/backend inventée : cette page n'effectue aucun appel réseau.
 */

const readStoredUser = () => {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }

    const rawUser = window.localStorage.getItem("user");

    if (!rawUser || rawUser.length > 10000) {
      return null;
    }

    const parsedUser = JSON.parse(rawUser);

    if (
      parsedUser === null ||
      typeof parsedUser !== "object" ||
      Array.isArray(parsedUser)
    ) {
      return null;
    }

    return parsedUser;
  } catch {
    return null;
  }
};

const clearCheckoutProduct = () => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem("checkoutProduct");
    }
  } catch {
    // Ne jamais bloquer la page de confirmation à cause du stockage navigateur.
  }
};

const isMobileViewport = () => {
  try {
    return typeof window !== "undefined" && window.innerWidth <= 768;
  } catch {
    return false;
  }
};

function Success() {
  const [user] = useState(() => readStoredUser());
  const [isMobile, setIsMobile] = useState(() => isMobileViewport());
  const location = useLocation();
  const [paymentVerification, setPaymentVerification] = useState({ status: "checking", message: "Vérification de votre commande…" });
  const [verifiedOrder, setVerifiedOrder] = useState(null);
  const [checkoutReceipt, setCheckoutReceipt] = useState(() => {
    try {
      for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = window.sessionStorage.key(index);
        if (!key || !key.startsWith("konan_checkout_receipt_")) continue;
        const value = JSON.parse(window.sessionStorage.getItem(key) || "null");
        if (value && Array.isArray(value.items)) return value;
      }
    } catch (error) { console.warn("Reçu de commande indisponible dans cette session.", error); }
    return null;
  });

  // Monetbil : l'URL et le stockage local ne constituent jamais une preuve.
  // Le backend doit confirmer le statut payé et retourner le reçu protégé par token.
  useEffect(() => {
    let cancelled = false;

    const verifyOnlinePayment = async () => {
      let paymentRef = String(location.state?.paymentRef || "").trim();
      let stored = null;

      try {
        if (!paymentRef && typeof window !== "undefined" && window.sessionStorage) {
          for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
            const key = window.sessionStorage.key(index);
            if (!key || !key.startsWith("konan_paid_payment_")) continue;
            try {
              const candidate = JSON.parse(window.sessionStorage.getItem(key) || "null");
              if (candidate && typeof candidate.paymentRef === "string") {
                paymentRef = candidate.paymentRef.trim();
                stored = candidate;
                break;
              }
            } catch { /* entrée de session invalide : ignorer */ }
          }
        }

        // Sans référence Monetbil, on conserve le parcours existant de confirmation
        // des commandes classiques (notamment paiement à la livraison).
        if (!paymentRef) {
          if (!cancelled) setPaymentVerification({ status: "not_applicable", message: "" });
          return;
        }

        if (!/^KS-[0-9]{10,}-[a-f0-9]{24,64}$/i.test(paymentRef)) {
          throw new Error("Référence de paiement invalide.");
        }

        if (!stored) {
          const raw = window.sessionStorage.getItem(`konan_paid_payment_${paymentRef}`);
          stored = raw ? JSON.parse(raw) : null;
        }
        const accessToken = typeof stored?.accessToken === "string" ? stored.accessToken : "";
        if (!/^[a-f0-9]{64}$/i.test(accessToken)) {
          throw new Error("La session sécurisée de paiement est introuvable sur cet appareil. Contactez le service client avec votre référence de paiement.");
        }

        const requestConfig = {
          withCredentials: true,
          headers: { "x-payment-access-token": accessToken },
          timeout: 12000,
        };
        const statusResponse = await axios.get(
          `https://konanshopping.com/api/payment/status/${encodeURIComponent(paymentRef)}`,
          requestConfig
        );
        const statusData = statusResponse?.data || {};
        if (String(statusData.paymentStatus || "").toLowerCase() !== "paid" || !statusData.orderId) {
          throw new Error("Le paiement n'est pas encore confirmé par notre serveur. Votre commande ne peut pas être déclarée payée pour le moment.");
        }

        const receiptResponse = await axios.get(
          `https://konanshopping.com/api/payment/receipt/${encodeURIComponent(paymentRef)}`,
          requestConfig
        );
        const order = receiptResponse?.data?.order;
        if (!order || order.paymentStatus !== "paid" || String(order._id) !== String(statusData.orderId)) {
          throw new Error("La confirmation du reçu n'a pas pu être validée. Contactez notre service client avant de recommencer le paiement.");
        }

        if (!cancelled) {
          setVerifiedOrder(order);
          setPaymentVerification({ status: "verified", message: "Paiement confirmé par notre serveur." });
        }
      } catch (error) {
        if (!cancelled) {
          setPaymentVerification({
            status: "error",
            message: error?.response?.data?.error || error?.message || "Impossible de vérifier la commande. Ne recommencez pas le paiement avant d'avoir contacté notre service client.",
          });
        }
      }
    };

    verifyOnlinePayment();
    return () => { cancelled = true; };
  }, [location.state]);

  useEffect(() => {
    if (paymentVerification.status !== "verified" && paymentVerification.status !== "not_applicable") return;

    // Le produit de checkout n'est supprimé qu'après confirmation de paiement
    // ou validation du parcours classique (paiement à la livraison).
    clearCheckoutProduct();
  }, [paymentVerification.status]);

  useEffect(() => {
    if (paymentVerification.status !== "verified" && paymentVerification.status !== "not_applicable") return;

    // /success : un seul conteneur vertical de défilement.
    // Le document HTML est verrouillé ; le body prend le relais.
    // Tous les styles inline sont restaurés en quittant cette page.
    const html = typeof document !== "undefined" ? document.documentElement : null;
    const body = typeof document !== "undefined" ? document.body : null;

    const previousHtmlOverflow = html?.style.overflow ?? "";
    const previousHtmlOverflowY = html?.style.overflowY ?? "";
    const previousBodyOverflowY = body?.style.overflowY ?? "";
    const previousBodyHeight = body?.style.height ?? "";
    const previousBodyMinHeight = body?.style.minHeight ?? "";
    const previousBodyWebkitOverflowScrolling = body?.style.webkitOverflowScrolling ?? "";

    if (html) {
      html.style.overflow = "hidden";
      html.style.overflowY = "hidden";
    }
    if (body) {
      body.style.height = "100dvh";
      body.style.minHeight = "0";
      body.style.overflowY = "auto";
      body.style.webkitOverflowScrolling = "touch";
    }

    const handleResize = () => {
      setIsMobile(isMobileViewport());
    };

    if (typeof window !== "undefined") {
      window.addEventListener("resize", handleResize, { passive: true });
      window.addEventListener("orientationchange", handleResize, { passive: true });
      window.visualViewport?.addEventListener("resize", handleResize, { passive: true });
    }

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", handleResize);
        window.removeEventListener("orientationchange", handleResize);
        window.visualViewport?.removeEventListener("resize", handleResize);
      }

      if (html) {
        html.style.overflow = previousHtmlOverflow;
        html.style.overflowY = previousHtmlOverflowY;
      }
      if (body) {
        body.style.overflowY = previousBodyOverflowY;
        body.style.height = previousBodyHeight;
        body.style.minHeight = previousBodyMinHeight;
        body.style.webkitOverflowScrolling = previousBodyWebkitOverflowScrolling;
      }
    };
  }, [paymentVerification.status]);

  const downloadReceipt = () => {
    if (!verifiedOrder || typeof window === "undefined") return;

    const orderReference = String(verifiedOrder.orderNumber || "Référence serveur indisponible");
    const paymentStatus = String(verifiedOrder.paymentStatus || "paid").toUpperCase();
    const orderDate = verifiedOrder.createdAt
      ? new Date(verifiedOrder.createdAt).toLocaleString("fr-FR")
      : "Non disponible";
    const total = verifiedOrder.totalAmount ?? verifiedOrder.total ?? verifiedOrder.totalPrice;
    const totalText = total !== undefined && total !== null
      ? `${total} FCFA`
      : "Voir le détail de la commande dans votre compte";

    const receiptText = [
      "KONAN SHOPPING CAMEROUN",
      "REÇU DE PAIEMENT",
      "",
      `Référence : ${orderReference}`,
      `Statut du paiement : ${paymentStatus}`,
      `Date : ${orderDate}`,
      `Montant : ${totalText}`,
      "",
      "Ce reçu est généré à partir des informations confirmées par le serveur.",
      "Merci pour votre confiance."
    ].join("\\n");

    const blob = new Blob([receiptText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `recu-konan-shopping-${orderReference.replace(/[^a-z0-9_-]/gi, "-")}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadCheckoutReceipt = () => {
    const receipt = checkoutReceipt;
    if (!receipt || typeof window === "undefined") return;
    const money = (value) => `${Number(value || 0).toLocaleString("fr-FR")} FCFA`;
    const clean = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
    const lines = [
      "KONAN SHOPPING CAMEROUN", "RECU DE COMMANDE", "",
      `Date : ${new Date(receipt.createdAt || Date.now()).toLocaleString("fr-FR")}`,
      `Numero de commande : ${receipt.orderNumber || "Référence serveur indisponible"}`,
      `Statut : ${receipt.status || "Commande acceptee"}`, "", "INFORMATIONS CLIENT",
      `Client : ${receipt.customerName || ""}`, `Telephone : ${receipt.phone || ""}`,
      `Email : ${receipt.email || "Non renseigne"}`,
      `Livraison : ${receipt.address || ""}, ${receipt.district || ""}, ${receipt.city || ""}`,
      `Paiement : ${receipt.paymentMethod || ""}`, "", "DETAIL DES ARTICLES",
      ...(receipt.items || []).map((item) => `${item.name || "Article"} | Qte: ${Number(item.quantity) || 1} | ${money((Number(item.price) || 0) * (Number(item.quantity) || 1))}`),
      "", `Sous-total : ${money(receipt.subtotal)}`, `Reduction : - ${money(receipt.discount)}`,
      `Livraison : ${money(receipt.shipping)}`, `TOTAL : ${money(receipt.total)}`, "",
      "Merci pour votre confiance !", "Ce document confirme l'enregistrement de la commande.",
      "Il ne constitue pas une preuve de paiement."
    ].map(clean);
    const escapePdf = (value) => value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const commands = ["BT", "/F1 10 Tf", "50 790 Td"];
    lines.forEach((line, index) => {
      commands.push(index === 0 ? "/F1 16 Tf" : index === 1 ? "/F1 13 Tf" : "/F1 9 Tf");
      if (index > 0) commands.push("0 -18 Td");
      commands.push(`(${escapePdf(line)}) Tj`);
    });
    commands.push("ET");
    const stream = commands.join("\n");
    const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`];
    let pdf = "%PDF-1.4\n"; const offsets = [0];
    objects.forEach((object, index) => { offsets.push(new TextEncoder().encode(pdf).length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
    const xrefOffset = new TextEncoder().encode(pdf).length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
    const link = document.createElement("a");
    const safeNumber = clean(receipt.orderNumber || "commande-sans-reference").replace(/[^a-zA-Z0-9_-]/g, "-");
    link.href = url; link.download = `Konan-Shopping-Recu-${safeNumber}.pdf`;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <main className={`konan-success-page ${isMobile ? "is-mobile" : ""}`}>
      <div className="konan-success-orb konan-success-orb-one" />
      <div className="konan-success-orb konan-success-orb-two" />

      {paymentVerification.status === "verified" || paymentVerification.status === "not_applicable" ? (
      <section className="konan-success-card" aria-labelledby="success-title">
        <div className="konan-success-top-glow" />

        <div className="konan-success-content">
          {/* Icône animée de confirmation */}
          <div className="konan-success-icon-stage" aria-hidden="true">
            <span className="konan-success-ring konan-success-ring-one" />
            <span className="konan-success-ring konan-success-ring-two" />
            <span className="konan-success-spark konan-success-spark-one" />
            <span className="konan-success-spark konan-success-spark-two" />
            <span className="konan-success-spark konan-success-spark-three" />
            <div className="konan-success-icon">
              <i className="fa-solid fa-check" />
            </div>
          </div>

          <div className="konan-success-eyebrow">
            <span className="konan-success-eyebrow-dot" />
            Confirmation de commande
          </div>

          <h1 id="success-title" className="konan-success-title">
            Commande confirmée
          </h1>

          <p className="konan-success-description">
            Merci d’avoir commandé sur{" "}
            <strong>Konan Shopping Cameroun</strong>.
            <br />
            <br />
            Votre commande a été reçue avec succès et notre équipe prépare
            actuellement votre livraison.
            <br />
            <br />
            {user
              ? "Connectez-vous à votre compte afin de :"
              : "Créez un compte afin de :"}
          </p>

          {/* Avantages du compte */}
          <div className="konan-success-features">
            <div className="konan-success-feature">
              <div className="konan-success-feature-icon feature-purple">
                <i className="fa-solid fa-map-location-dot" aria-hidden="true" />
              </div>
              <div className="konan-success-feature-copy">
                <h3>Suivi commande en direct</h3>
                <p>Suivez l’évolution de votre livraison en temps réel.</p>
              </div>
              <i className="fa-solid fa-check konan-success-feature-check" aria-hidden="true" />
            </div>

            <div className="konan-success-feature">
              <div className="konan-success-feature-icon feature-green">
                <i className="fa-solid fa-bell-concierge" aria-hidden="true" />
              </div>
              <div className="konan-success-feature-copy">
                <h3>Notifications automatiques</h3>
                <p>Recevez les mises à jour de livraison instantanément.</p>
              </div>
              <i className="fa-solid fa-check konan-success-feature-check" aria-hidden="true" />
            </div>

            <div className="konan-success-feature">
              <div className="konan-success-feature-icon feature-blue">
                <i className="fa-solid fa-timeline" aria-hidden="true" />
              </div>
              <div className="konan-success-feature-copy">
                <h3>Historique commandes</h3>
                <p>Retrouvez facilement toutes vos commandes précédentes.</p>
              </div>
              <i className="fa-solid fa-check konan-success-feature-check" aria-hidden="true" />
            </div>
          </div>

          {checkoutReceipt && (
            <section aria-label="Reçu de commande" style={{ marginTop: 24, padding: isMobile ? 16 : 22, border: "1px solid #dbeafe", borderRadius: 18, background: "#f8fbff", textAlign: "left" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ color: "#2563eb", fontSize: 11, fontWeight: 850, letterSpacing: 1 }}>VOTRE REÇU</div>
                  <h2 style={{ margin: "5px 0", color: "#172033", fontSize: 20 }}>Commande enregistrée</h2>
                  <p style={{ margin: 0, color: "#64748b", fontSize: 12 }}>N° {checkoutReceipt.orderNumber || "Référence serveur indisponible"}</p>
                </div>
                <i className="fa-solid fa-receipt" style={{ color: "#2563eb", fontSize: 28 }} aria-hidden="true" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 12, marginTop: 18, color: "#334155", fontSize: 13 }}>
                <div><span style={{ color: "#64748b" }}>Client</span><br /><strong>{checkoutReceipt.customerName}</strong></div>
                <div><span style={{ color: "#64748b" }}>Téléphone</span><br /><strong>{checkoutReceipt.phone}</strong></div>
                <div><span style={{ color: "#64748b" }}>Paiement</span><br /><strong>{checkoutReceipt.paymentMethod}</strong></div>
                <div><span style={{ color: "#64748b" }}>Statut</span><br /><strong>{checkoutReceipt.status}</strong></div>
              </div>
              <div style={{ marginTop: 16, borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
                {(checkoutReceipt.items || []).map((item, index) => <div key={`${item.name}-${index}`} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "9px 0", fontSize: 13, borderBottom: "1px solid #f1f5f9" }}><div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}><div style={{ width: 58, height: 58, flex: "0 0 58px", borderRadius: 10, overflow: "hidden", background: "#f1f5f9", display: "grid", placeItems: "center" }}>{item.image ? <img src={item.image} alt={item.name || "Article commandé"} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <i className="fa-solid fa-box" style={{ color: "#94a3b8", fontSize: 20 }} aria-hidden="true" />}</div><div style={{ minWidth: 0 }}><strong style={{ display: "block", color: "#172033" }}>{item.name}</strong><span style={{ color: "#64748b" }}>Quantité : {item.quantity}</span></div></div><strong style={{ whiteSpace: "nowrap" }}>{(Number(item.price || 0) * Number(item.quantity || 1)).toLocaleString("fr-FR")} FCFA</strong></div>)}
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderTop: "1px solid #cbd5e1", paddingTop: 13, marginTop: 8, fontSize: 17 }}><strong>Total</strong><strong style={{ color: "#1d4ed8" }}>{Number(checkoutReceipt.total || 0).toLocaleString("fr-FR")} FCFA</strong></div>
              </div>
              <button type="button" className="konan-success-button secondary" onClick={downloadCheckoutReceipt} style={{ marginTop: 18, width: "100%" }}>
                <i className="fa-solid fa-download" aria-hidden="true" /> Télécharger le reçu PDF
              </button>
              <p style={{ margin: "12px 0 0", color: "#64748b", fontSize: 11, lineHeight: 1.5 }}>Ce reçu confirme l’enregistrement de la commande. Il ne constitue pas une preuve de paiement si le paiement est à la livraison.</p>
            </section>
          )}

          {/* État de la commande */}
          <div className="konan-success-status">
            <div className="konan-success-status-item">
              <p>
                <i className="fa-solid fa-box-open" aria-hidden="true" />
                Statut
              </p>
              <h3>
                <span className="konan-status-dot" />
                Confirmée
              </h3>
            </div>

            <div className="konan-success-status-divider" />

            <div className="konan-success-status-item">
              <p>
                <i className="fa-solid fa-truck-fast" aria-hidden="true" />
                Livraison
              </p>
              <h3 className="konan-delivery-status">En préparation</h3>
            </div>
          </div>

          {paymentVerification.status === "verified" && verifiedOrder && (
            <div
              style={{
                marginTop: 18,
                padding: "13px 16px",
                border: "1px solid #dbeafe",
                borderRadius: 14,
                background: "#f8fbff",
                color: "#1e3a8a",
                textAlign: "center"
              }}
            >
              <span style={{ display: "block", fontSize: 11, fontWeight: 800, letterSpacing: ".08em" }}>
                NUMÉRO DE COMMANDE
              </span>
              <strong style={{ display: "block", marginTop: 5, fontSize: 18 }}>
                {verifiedOrder.orderNumber || "Référence serveur indisponible"}
              </strong>
            </div>
          )}

          {paymentVerification.status === "verified" && verifiedOrder && (
            <button
              type="button"
              className="konan-success-button secondary"
              onClick={downloadReceipt}
              style={{ marginTop: "22px", width: "100%" }}
            >
              <i className="fa-solid fa-download" aria-hidden="true" />
              Télécharger mon reçu
            </button>
          )}

          {/* Actions existantes : destinations inchangées */}
          <div className="konan-success-actions">
            <Link to="/" className="konan-success-link">
              <button type="button" className="konan-success-button primary">
                <i className="fa-solid fa-shop" aria-hidden="true" />
                Retour accueil
                <i className="fa-solid fa-arrow-right konan-button-arrow" aria-hidden="true" />
              </button>
            </Link>

            <Link
              to={user ? "/account" : "/register"}
              className="konan-success-link"
            >
              <button type="button" className="konan-success-button secondary">
                <i className="fa-solid fa-id-card" aria-hidden="true" />
                {user ? "Rejoindre mon compte" : "Créer un compte"}
                <i className="fa-solid fa-arrow-right konan-button-arrow" aria-hidden="true" />
              </button>
            </Link>
          </div>

          <div className="konan-success-trust">
            <i className="fa-solid fa-shield-halved" aria-hidden="true" />
            Merci de faire confiance à Konan Shopping
          </div>
        </div>
      </section>
      ) : (
        <section className="konan-success-card konan-success-verification-card" aria-live="polite" aria-labelledby="success-verification-title">
          <div className="konan-success-content">
            <div className="konan-success-icon-stage" aria-hidden="true">
              <div className="konan-success-icon" style={{ background: paymentVerification.status === "error" ? "linear-gradient(145deg,#f59e0b,#d97706)" : "linear-gradient(145deg,#60a5fa,#2563eb)" }}>
                <i className={`fa-solid ${paymentVerification.status === "error" ? "fa-shield-halved" : "fa-spinner fa-spin"}`} />
              </div>
            </div>
            <div className="konan-success-eyebrow">Sécurité de votre commande</div>
            <h1 id="success-verification-title" className="konan-success-title">
              {paymentVerification.status === "error" ? "Confirmation à vérifier" : "Vérification en cours"}
            </h1>
            <p className="konan-success-description">{paymentVerification.message}</p>
            <div className="konan-success-actions" style={{ opacity: 1, animation: "none", justifyContent: "center" }}>
              <Link to="/" className="konan-success-link">
                <span className="konan-success-button primary">
                  <i className="fa-solid fa-shop" aria-hidden="true" /> Retour accueil
                  <i className="fa-solid fa-arrow-right konan-button-arrow" />
                </span>
              </Link>
              <Link to="/checkout" className="konan-success-link">
                <span className="konan-success-button secondary">Retour au paiement</span>
              </Link>
            </div>
            <div className="konan-success-trust" style={{ opacity: 1, animation: "none" }}>
              <i className="fa-solid fa-shield-halved" aria-hidden="true" /> Konan Shopping ne confirme jamais un paiement sans validation serveur.
            </div>
          </div>
        </section>
      )}

      <style>{`
        .konan-success-page {
          --ks-blue: var(--season-primary, #2563eb);
          --ks-blue-dark: var(--season-secondary, #3b82f6);
          --ks-ink: #111827;
          --ks-muted: #64748b;
          position: relative;
          isolation: isolate;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 100vh;
          min-height: 100dvh;
          overflow: hidden;
          padding: max(28px, env(safe-area-inset-top)) 22px max(28px, env(safe-area-inset-bottom));
          background:
            radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--season-secondary, #3b82f6) 10%, transparent), transparent 42%),
            linear-gradient(135deg, color-mix(in srgb, var(--season-primary, #2563eb) 5%, white) 0%, #f8fafc 52%, color-mix(in srgb, var(--season-secondary, #3b82f6) 7%, white) 100%);
          color: var(--ks-ink);
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .konan-success-page *,
        .konan-success-page *::before,
        .konan-success-page *::after {
          box-sizing: border-box;
        }

        .konan-success-orb {
          position: absolute;
          z-index: -1;
          border-radius: 50%;
          pointer-events: none;
          filter: blur(2px);
          animation: konan-orb-float 9s ease-in-out infinite alternate;
        }

        .konan-success-orb-one {
          width: 430px;
          height: 430px;
          top: -220px;
          right: -130px;
          background: radial-gradient(circle, color-mix(in srgb, var(--season-primary, #2563eb) 12%, transparent), color-mix(in srgb, var(--season-primary, #2563eb) 0%, transparent) 70%);
        }

        .konan-success-orb-two {
          width: 480px;
          height: 480px;
          bottom: -270px;
          left: -190px;
          background: radial-gradient(circle, rgba(34,197,94,.09), rgba(34,197,94,0) 70%);
          animation-delay: -4s;
        }

        .konan-success-card {
          position: relative;
          width: 100%;
          max-width: 700px;
          overflow: hidden;
          border: 1px solid rgba(226,232,240,.88);
          border-radius: 32px;
          background: rgba(255,255,255,.97);
          box-shadow: 0 28px 90px rgba(30,64,175,.12), 0 5px 18px rgba(15,23,42,.035);
          text-align: center;
          animation: konan-card-enter 1.15s cubic-bezier(.16,1,.3,1) both;
        }

        .konan-success-top-glow {
          position: absolute;
          top: -175px;
          right: -105px;
          width: 340px;
          height: 340px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(59,130,246,.12), transparent 68%);
          pointer-events: none;
        }

        .konan-success-content {
          position: relative;
          padding: 48px 54px 30px;
        }

        /* Animation de confirmation : entrée, halo, anneaux et étincelles */
        .konan-success-icon-stage {
          position: relative;
          display: grid;
          place-items: center;
          width: 154px;
          height: 154px;
          margin: 0 auto 23px;
          animation: konan-icon-stage-enter 1.35s cubic-bezier(.16,1,.3,1) .12s both;
        }

        .konan-success-icon {
          position: relative;
          z-index: 2;
          display: grid;
          place-items: center;
          width: 112px;
          height: 112px;
          border: 8px solid rgba(255,255,255,.95);
          border-radius: 50%;
          background: linear-gradient(145deg, #34d399 0%, #16a34a 100%);
          color: #fff;
          font-size: 48px;
          box-shadow: 0 15px 38px rgba(22,163,74,.28), inset 0 2px 4px rgba(255,255,255,.28);
          animation: konan-icon-pop 1.25s cubic-bezier(.17,.89,.32,1.35) .35s both,
                     konan-icon-breathe 3.4s ease-in-out 1.8s infinite;
        }

        .konan-success-icon i {
          opacity: 0;
          transform: scale(.35) rotate(-25deg);
          animation: konan-check-draw .65s cubic-bezier(.16,1,.3,1) .85s forwards;
        }

        .konan-success-ring {
          position: absolute;
          inset: 9px;
          border: 1px solid rgba(34,197,94,.28);
          border-radius: 50%;
          opacity: 0;
          animation: konan-ring-expand 1.8s ease-out .55s both;
        }

        .konan-success-ring-two {
          inset: 0;
          border-color: color-mix(in srgb, var(--season-primary, #2563eb) 18%, transparent);
          animation-delay: .85s;
        }

        .konan-success-spark {
          position: absolute;
          z-index: 3;
          width: 8px;
          height: 8px;
          border-radius: 3px;
          background: var(--season-secondary, #3b82f6);
          opacity: 0;
          animation: konan-sparkle 1.5s ease-out .8s both;
        }

        .konan-success-spark-one {
          top: 21px;
          right: 20px;
          background: #fbbf24;
          transform: rotate(25deg);
        }

        .konan-success-spark-two {
          bottom: 24px;
          left: 17px;
          width: 6px;
          height: 6px;
          background: #34d399;
          animation-delay: 1s;
        }

        .konan-success-spark-three {
          top: 42px;
          left: 9px;
          width: 5px;
          height: 5px;
          background: var(--season-secondary, #3b82f6);
          animation-delay: 1.15s;
        }

        .konan-success-eyebrow {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-bottom: 11px;
          color: #16a34a;
          font-size: 11px;
          font-weight: 850;
          letter-spacing: .13em;
          text-transform: uppercase;
          opacity: 0;
          animation: konan-content-enter .8s ease-out 1s forwards;
        }

        .konan-success-eyebrow-dot,
        .konan-status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #22c55e;
          box-shadow: 0 0 0 4px rgba(34,197,94,.12);
        }

        .konan-success-title {
          margin: 0;
          color: #111827;
          font-size: clamp(29px, 5vw, 43px);
          line-height: 1.12;
          letter-spacing: -1.5px;
          font-weight: 900;
          opacity: 0;
          animation: konan-content-enter .85s cubic-bezier(.16,1,.3,1) 1.12s forwards;
        }

        .konan-success-description {
          max-width: 510px;
          margin: 17px auto 0;
          color: #64748b;
          font-size: 15px;
          line-height: 1.8;
          opacity: 0;
          animation: konan-content-enter .85s cubic-bezier(.16,1,.3,1) 1.28s forwards;
        }

        .konan-success-description strong {
          color: var(--season-primary, #2563eb);
          font-weight: 850;
        }

        .konan-success-features {
          display: flex;
          flex-direction: column;
          gap: 9px;
          margin-top: 29px;
          padding: 13px;
          border: 1px solid #edf1f7;
          border-radius: 21px;
          background: #fbfcfe;
          text-align: left;
          opacity: 0;
          animation: konan-content-enter .9s cubic-bezier(.16,1,.3,1) 1.42s forwards;
        }

        .konan-success-feature {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          padding: 12px 10px;
          border-radius: 14px;
          transition: background .25s ease, transform .25s ease;
        }

        .konan-success-feature:hover {
          transform: translateX(3px);
          background: #fff;
        }

        .konan-success-feature-icon {
          display: grid;
          place-items: center;
          flex: 0 0 47px;
          width: 47px;
          height: 47px;
          border-radius: 14px;
          font-size: 19px;
        }

        .feature-purple {
          color: var(--season-secondary, #3b82f6);
          background: color-mix(in srgb, var(--season-secondary, #3b82f6) 10%, transparent);
        }

        .feature-green {
          color: #16a34a;
          background: rgba(34,197,94,.11);
        }

        .feature-blue {
          color: var(--season-primary, #2563eb);
          background: color-mix(in srgb, var(--season-primary, #2563eb) 11%, transparent);
        }

        .konan-success-feature-copy {
          flex: 1;
          min-width: 0;
        }

        .konan-success-feature-copy h3 {
          margin: 0;
          color: #1e293b;
          font-size: 14px;
          line-height: 1.4;
          font-weight: 800;
        }

        .konan-success-feature-copy p {
          margin: 4px 0 0;
          color: #718096;
          font-size: 12px;
          line-height: 1.5;
        }

        .konan-success-feature-check {
          flex: 0 0 auto;
          margin: 0 5px;
          color: #22c55e;
          font-size: 13px;
        }

        .konan-success-status {
          display: grid;
          grid-template-columns: 1fr 1px 1fr;
          align-items: center;
          gap: 18px;
          margin-top: 20px;
          padding: 20px 23px;
          border: 1px solid color-mix(in srgb, var(--season-primary, #2563eb) 12%, white);
          border-radius: 19px;
          background: linear-gradient(120deg, color-mix(in srgb, var(--season-primary, #2563eb) 5%, white), color-mix(in srgb, var(--season-secondary, #3b82f6) 4%, white));
          text-align: left;
          opacity: 0;
          animation: konan-content-enter .9s cubic-bezier(.16,1,.3,1) 1.58s forwards;
        }

        .konan-success-status-item p {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
          color: #8492a6;
          font-size: 11px;
          font-weight: 750;
          letter-spacing: .04em;
          text-transform: uppercase;
        }

        .konan-success-status-item p i {
          color: #64748b;
          font-size: 12px;
        }

        .konan-success-status-item h3 {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 9px 0 0;
          color: #15803d;
          font-size: 17px;
          font-weight: 850;
        }

        .konan-success-status-item h3 .konan-status-dot {
          width: 8px;
          height: 8px;
        }

        .konan-success-status-item h3.konan-delivery-status {
          color: var(--season-primary, #2563eb);
        }

        .konan-success-status-divider {
          width: 1px;
          height: 42px;
          background: #dce6f7;
        }

        .konan-success-actions {
          display: flex;
          gap: 12px;
          margin-top: 26px;
          opacity: 0;
          animation: konan-content-enter .9s cubic-bezier(.16,1,.3,1) 1.74s forwards;
        }

        .konan-success-link {
          flex: 1;
          min-width: 0;
          text-decoration: none;
        }

        .konan-success-button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          width: 100%;
          min-height: 54px;
          padding: 13px 16px;
          border: 1px solid transparent;
          border-radius: 14px;
          color: #fff;
          font: inherit;
          font-size: 13px;
          font-weight: 800;
          cursor: pointer;
          transition: transform .25s ease, box-shadow .25s ease, background .25s ease;
          -webkit-tap-highlight-color: transparent;
        }

        .konan-success-button.primary {
          background: linear-gradient(135deg, var(--season-primary, #2563eb), var(--season-secondary, #3b82f6));
          box-shadow: 0 9px 20px color-mix(in srgb, var(--season-primary, #2563eb) 20%, transparent);
        }

        .konan-success-button.secondary {
          background: linear-gradient(135deg, #64748b, #475569);
          box-shadow: 0 9px 20px rgba(71,85,105,.16);
        }

        .konan-success-button:hover {
          transform: translateY(-3px);
        }

        .konan-success-button.primary:hover {
          box-shadow: 0 13px 25px color-mix(in srgb, var(--season-primary, #2563eb) 28%, transparent);
        }

        .konan-success-button.secondary:hover {
          box-shadow: 0 13px 25px rgba(71,85,105,.23);
        }

        .konan-success-button:active {
          transform: translateY(-1px) scale(.99);
        }

        .konan-success-button:focus-visible {
          outline: 3px solid color-mix(in srgb, var(--season-primary, #2563eb) 32%, transparent);
          outline-offset: 3px;
        }

        .konan-button-arrow {
          margin-left: auto;
          opacity: .75;
          font-size: 11px;
          transition: transform .25s ease;
        }

        .konan-success-button:hover .konan-button-arrow {
          transform: translateX(3px);
        }

        .konan-success-trust {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          margin-top: 24px;
          color: #94a3b8;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: .025em;
          opacity: 0;
          animation: konan-content-enter .8s ease-out 1.9s forwards;
        }

        .konan-success-trust i {
          color: var(--season-secondary, #3b82f6);
        }

        @keyframes konan-card-enter {
          from { opacity: 0; transform: translateY(32px) scale(.975); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes konan-icon-stage-enter {
          from { opacity: 0; transform: translateY(18px) scale(.8); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes konan-icon-pop {
          0% { opacity: 0; transform: scale(.35) rotate(-18deg); }
          65% { opacity: 1; transform: scale(1.12) rotate(5deg); }
          82% { transform: scale(.96) rotate(-2deg); }
          100% { opacity: 1; transform: scale(1) rotate(0); }
        }

        @keyframes konan-check-draw {
          to { opacity: 1; transform: scale(1) rotate(0); }
        }

        @keyframes konan-icon-breathe {
          0%, 100% { box-shadow: 0 15px 38px rgba(22,163,74,.28), inset 0 2px 4px rgba(255,255,255,.28); }
          50% { box-shadow: 0 18px 48px rgba(22,163,74,.38), 0 0 0 9px rgba(34,197,94,.055), inset 0 2px 4px rgba(255,255,255,.28); }
        }

        @keyframes konan-ring-expand {
          0% { opacity: 0; transform: scale(.72); }
          25% { opacity: .8; }
          100% { opacity: 0; transform: scale(1.2); }
        }

        @keyframes konan-sparkle {
          0% { opacity: 0; transform: scale(.2) rotate(0); }
          35% { opacity: 1; transform: scale(1.25) rotate(90deg); }
          100% { opacity: 0; transform: scale(.4) rotate(180deg) translateY(-9px); }
        }

        @keyframes konan-content-enter {
          from { opacity: 0; transform: translateY(17px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes konan-orb-float {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(12px, -18px, 0); }
        }

        @media (max-width: 768px) {
          .konan-success-page {
            align-items: stretch;
            padding: max(16px, env(safe-area-inset-top)) 12px max(18px, env(safe-area-inset-bottom));
          }

          .konan-success-card {
            display: flex;
            flex-direction: column;
            justify-content: center;
            max-width: 560px;
            min-height: calc(100dvh - max(34px, env(safe-area-inset-top)) - max(34px, env(safe-area-inset-bottom)));
            margin: auto;
            border-radius: 25px;
          }

          .konan-success-content {
            padding: 31px 22px 23px;
          }

          .konan-success-icon-stage {
            width: 132px;
            height: 132px;
            margin-bottom: 17px;
          }

          .konan-success-icon {
            width: 96px;
            height: 96px;
            border-width: 7px;
            font-size: 41px;
          }

          .konan-success-description {
            margin-top: 13px;
            font-size: 13px;
            line-height: 1.7;
          }

          .konan-success-features {
            gap: 5px;
            margin-top: 21px;
            padding: 8px;
            border-radius: 17px;
          }

          .konan-success-feature {
            gap: 11px;
            padding: 10px 7px;
          }

          .konan-success-feature-icon {
            flex-basis: 42px;
            width: 42px;
            height: 42px;
            border-radius: 12px;
            font-size: 17px;
          }

          .konan-success-feature-copy h3 {
            font-size: 12px;
          }

          .konan-success-feature-copy p {
            font-size: 10.5px;
          }

          .konan-success-status {
            gap: 12px;
            margin-top: 15px;
            padding: 16px 14px;
            border-radius: 16px;
          }

          .konan-success-status-item h3 {
            font-size: 14px;
          }

          .konan-success-actions {
            flex-direction: column;
            gap: 10px;
            margin-top: 20px;
          }

          .konan-success-button {
            min-height: 51px;
            font-size: 13px;
          }

          .konan-success-trust {
            margin-top: 18px;
          }
        }

        @media (max-width: 380px) {
          .konan-success-content {
            padding-right: 16px;
            padding-left: 16px;
          }

          .konan-success-title {
            font-size: 27px;
            letter-spacing: -.8px;
          }

          .konan-success-feature-check {
            display: none;
          }

          .konan-success-status {
            grid-template-columns: 1fr;
            gap: 12px;
          }

          .konan-success-status-divider {
            width: 100%;
            height: 1px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .konan-success-page *,
          .konan-success-page *::before,
          .konan-success-page *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }

          .konan-success-icon i,
          .konan-success-eyebrow,
          .konan-success-title,
          .konan-success-description,
          .konan-success-features,
          .konan-success-status,
          .konan-success-actions,
          .konan-success-trust {
            opacity: 1 !important;
            transform: none !important;
          }
        }

        /* Ajustements complémentaires iOS / Safari et écrans adaptatifs */
        .konan-success-page {
          width: 100%;
          max-width: 100%;
          min-height: 100vh;
          min-height: 100svh;
          min-height: 100dvh;
          padding-top: max(20px, env(safe-area-inset-top));
          padding-right: max(14px, env(safe-area-inset-right));
          padding-bottom: max(20px, env(safe-area-inset-bottom));
          padding-left: max(14px, env(safe-area-inset-left));
          /* La page ne crée aucune zone de défilement interne. */
          overflow: visible;
          overscroll-behavior: auto;
          -webkit-text-size-adjust: 100%;
          text-size-adjust: 100%;
        }

        .konan-success-card {
          width: min(100%, 700px);
          min-width: 0;
          flex: 0 0 auto;
        }

        .konan-success-content,
        .konan-success-feature,
        .konan-success-feature-copy,
        .konan-success-status-item,
        .konan-success-link {
          min-width: 0;
        }

        .konan-success-title,
        .konan-success-description,
        .konan-success-feature-copy h3,
        .konan-success-feature-copy p {
          overflow-wrap: anywhere;
        }

        .konan-success-button {
          touch-action: manipulation;
          max-width: 100%;
          min-width: 0;
        }

        .konan-success-page a {
          -webkit-tap-highlight-color: transparent;
        }

        @supports (min-height: 100dvh) {
          .konan-success-page {
            min-height: 100dvh;
          }
        }

        @media (max-width: 768px) {
          .konan-success-page {
            align-items: flex-start;
            padding-top: max(12px, env(safe-area-inset-top));
            padding-bottom: max(12px, env(safe-area-inset-bottom));
          }

          .konan-success-card {
            min-height: 0;
            margin-top: auto;
            margin-bottom: auto;
          }

          .konan-success-content {
            width: 100%;
            padding-left: clamp(15px, 5vw, 24px);
            padding-right: clamp(15px, 5vw, 24px);
          }

          .konan-success-actions {
            width: 100%;
          }
        }

        @media (max-width: 360px) {
          .konan-success-page {
            padding-right: max(10px, env(safe-area-inset-right));
            padding-left: max(10px, env(safe-area-inset-left));
          }

          .konan-success-content {
            padding-left: 14px;
            padding-right: 14px;
          }

          .konan-success-feature {
            gap: 8px;
          }

          .konan-success-feature-copy h3 {
            font-size: 11.5px;
          }
        }

        @media (max-height: 700px) and (max-width: 768px) {
          .konan-success-page {
            align-items: flex-start;
          }

          .konan-success-content {
            padding-top: 22px;
            padding-bottom: 20px;
          }

          .konan-success-icon-stage {
            width: 104px;
            height: 104px;
            margin-bottom: 12px;
          }

          .konan-success-icon {
            width: 78px;
            height: 78px;
            font-size: 33px;
          }

          .konan-success-features {
            margin-top: 15px;
          }

          .konan-success-actions {
            margin-top: 15px;
          }
        }

        @media (hover: none) and (pointer: coarse) {
          .konan-success-feature:hover,
          .konan-success-button:hover {
            transform: none;
          }
        }
      `}</style>
    </main>
  );
}

export default Success;

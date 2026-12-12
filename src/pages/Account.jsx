import {



  useState,



  useEffect,



  useRef



} from "react";







import {



  Link,



  useNavigate,



} from "react-router-dom";









import axios from "axios";









/* =========================================================

   SECURITY LAYER — compatible avec le backend JWT existant

   ========================================================= */

const API_BASE_URL = "https://konanshopping.com/api";

const API_TIMEOUT = 15000;



const isValidObjectId = (value) =>

  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);



const safeParse = (value, fallback = null) => {

  try {

    return value ? JSON.parse(value) : fallback;

  } catch {

    return fallback;

  }

};



const getStoredUser = () => {
  try {
    return safeParse(localStorage.getItem("user"), null);
  } catch {
    return null;
  }
};

const removeStoredUser = () => {
  try {
    localStorage.removeItem("user");
  } catch {
    // Le cookie HttpOnly reste la source d'authentification côté serveur.
  }
};

// =========================================================
// SYNCHRONISATION DU PANIER VISITEUR / COMPTE
// Le panier reste une donnée locale : l'authentification repose
// exclusivement sur la session serveur et le cookie HttpOnly.
// =========================================================
const getStableGuestId = () => {
  try {
    let id = localStorage.getItem("guestId");
    if (!id || !/^guest_[a-zA-Z0-9_-]{8,100}$/.test(id)) {
      const randomPart =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      id = `guest_${randomPart}`;
      localStorage.setItem("guestId", id);
    }
    return id;
  } catch {
    return "";
  }
};

const safeParseCart = (value) => {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const mergeGuestCartIntoAccount = (userId, guestId) => {
  if (
    !isValidObjectId(String(userId || "")) ||
    !/^guest_[a-zA-Z0-9_-]{8,100}$/.test(String(guestId || ""))
  ) {
    return;
  }

  try {
    const accountCartKey = `cart_${userId}`;
    const accountCheckoutKey = `checkoutCart_${userId}`;
    const guestCartKey = `cart_${guestId}`;
    const guestCheckoutKey = `checkoutCart_${guestId}`;

    const accountCheckout = safeParseCart(localStorage.getItem(accountCheckoutKey));
    const accountCart = safeParseCart(localStorage.getItem(accountCartKey));
    const guestCheckout = safeParseCart(localStorage.getItem(guestCheckoutKey));
    const guestCart = safeParseCart(localStorage.getItem(guestCartKey));

    // Les deux clés d'un même espace sont des copies du même panier :
    // ne prendre qu'une seule source pour éviter de doubler les quantités.
    const existingAccountCart = accountCheckout.length ? accountCheckout : accountCart;
    const visitorCart = guestCheckout.length ? guestCheckout : guestCart;

    const merged = new Map();

    [...visitorCart, ...existingAccountCart].forEach((item) => {
      if (
        !item ||
        typeof item !== "object" ||
        !isValidObjectId(String(item._id || ""))
      ) {
        return;
      }

      const id = String(item._id);
      const previous = merged.get(id);
      const quantity = Math.min(
        99,
        Math.max(1, Math.floor(Number(item.quantity) || 1))
      );

      merged.set(id, {
        ...previous,
        ...item,
        quantity: Math.min(99, (previous?.quantity || 0) + quantity),
      });
    });

    const finalCart = [...merged.values()];
    const totalQuantity = finalCart.reduce(
      (total, item) => total + (Number(item.quantity) || 1),
      0
    );

    // Écrire les deux copies du compte avant de retirer les clés visiteur.
    localStorage.setItem(accountCartKey, JSON.stringify(finalCart));
    localStorage.setItem(accountCheckoutKey, JSON.stringify(finalCart));
    localStorage.setItem("cartCount", String(totalQuantity));

    if (visitorCart.length) {
      localStorage.removeItem(guestCartKey);
      localStorage.removeItem(guestCheckoutKey);
    }

    window.dispatchEvent(new Event("cartUpdated"));
  } catch (error) {
    // Une indisponibilité du stockage ne doit jamais bloquer l'accès au compte.
    console.error("Synchronisation locale du panier impossible :", error);
  }
};



import {



  FaHeart,



  FaBoxOpen,



  FaGift,



  FaComments,



  FaClock,



  FaTruck,



  FaCheckCircle,



  FaTimesCircle,



  FaMapMarkerAlt,



  FaCreditCard,



  FaRobot,



  FaBullseye,



  FaArrowRight,



 FaUserCircle



} from "react-icons/fa";







import {



  FaCamera,



  FaTrash,



  FaTimes,



} from "react-icons/fa";







import {



  FaSignOutAlt,



  FaExclamationTriangle,



} from "react-icons/fa";







import { FaEnvelope } from "react-icons/fa";



import Conditions from "./Conditions";



import PrivacyPolicy from "./PrivacyPolicy";







import {



  FaShieldAlt,



  FaFileContract,



  FaLock,



  FaHeadset,



  FaWhatsapp



} from "react-icons/fa";











// Authentification par cookie HttpOnly
axios.defaults.withCredentials = true;

const getAuthConfig = () => ({
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  config.withCredentials = true;
  config.headers = config.headers || {};
  config.headers.Accept = "application/json";
  return config;
});

const handleUnauthorized = (error) => {
  if (error?.response?.status === 401) {
    localStorage.removeItem("user");
  }
  return Promise.reject(error);
};

api.interceptors.response.use(
  (response) => response,
  handleUnauthorized
);


// Réduit les photos avant l'envoi afin de respecter les limites JSON/MongoDB
// tout en conservant une qualité suffisante pour une photo de profil.
const compressProfileImage = async (file) => {
  const loadImage = async () => {
    if (typeof createImageBitmap === "function") {
      return await createImageBitmap(file);
    }

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Lecture de l'image impossible."));
      reader.readAsDataURL(file);
    });

    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image illisible."));
      image.src = dataUrl;
    });
  };

  const image = await loadImage();
  let width = image.width;
  let height = image.height;
  const maxDimension = 900;

  if (width > maxDimension || height > maxDimension) {
    const scale = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Compression de l'image indisponible.");

  const maxDataUrlLength = 1_250_000;
  let result = "";

  // Une photo de profil n'a pas besoin d'être animée : conversion JPEG
  // pour réduire fortement le poids, même si le fichier source est PNG/GIF.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    canvas.width = width;
    canvas.height = height;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const quality = [0.82, 0.74, 0.66, 0.58, 0.5][attempt];
    result = canvas.toDataURL("image/jpeg", quality);

    if (result.length <= maxDataUrlLength) break;

    width = Math.max(320, Math.round(width * 0.82));
    height = Math.max(320, Math.round(height * 0.82));
  }

  if (typeof image.close === "function") image.close();

  if (!result || result.length > maxDataUrlLength) {
    throw new Error("La photo est trop volumineuse après compression. Choisissez une autre image.");
  }

  return result;
};

function Account() {







const logout = async () => {
  try {
    // Le backend supprime les cookies HttpOnly : retirer seulement le localStorage
    // ne suffit pas à fermer une session sécurisée.
    await axios.post(
      `${API_BASE_URL}/auth/logout`,
      {},
      {
        withCredentials: true,
        timeout: API_TIMEOUT,
        headers: { Accept: "application/json" },
      }
    );
    removeStoredUser();
    window.location.href = "/login";
  } catch (error) {
    console.error("Erreur de déconnexion sécurisée :", error);
    alert("La déconnexion sécurisée n'a pas pu être confirmée. Vérifiez votre connexion puis réessayez.");
  }
};







  const navigate =



    useNavigate();







  const user = getStoredUser();

  const userId = user?._id ? String(user._id) : "";







  const [activeTab, setActiveTab] =



    useState("account");







const [profileImage, setProfileImage] =



  useState("");







  const [showPhotoModal,



  setShowPhotoModal] =



  useState(false);







  const fileInputRef =



  useRef(null);







const [showLogoutModal,



  setShowLogoutModal] =



  useState(false);







  const [unreadCount, setUnreadCount] =



  useState(0);







  const [pendingOrders, setPendingOrders] =



  useState(0);







const [shippedOrders, setShippedOrders] =



  useState(0);







const [deliveredOrders, setDeliveredOrders] =



  useState(0);







const [cancelledOrders, setCancelledOrders] =



  useState(0);

const [sessionVerified, setSessionVerified] = useState(false);







    useEffect(() => {
      let active = true;

      const verifySession = async () => {
        try {
          // La session réelle est vérifiée par le cookie HttpOnly.
          // Le contenu de localStorage sert uniquement à afficher le profil.
          const response = await axios.get(`${API_BASE_URL}/auth/session`, {
            withCredentials: true,
            timeout: API_TIMEOUT,
            headers: { Accept: "application/json" },
          });

          const sessionUser = response?.data?.user;
          const authenticated =
            response?.data?.authenticated === true &&
            response?.data?.type === "user" &&
            sessionUser &&
            isValidObjectId(String(sessionUser._id || ""));

          if (
            !authenticated ||
            String(sessionUser._id) !== userId
          ) {
            removeStoredUser();
            if (active) window.location.replace("/login");
            return;
          }

          // La session serveur et l'identité sont confirmées avant toute fusion.
          // Le panier visiteur est alors ajouté au panier du compte, sans toucher
          // aux cookies, tokens, ni aux mécanismes d'authentification.
          const guestId = getStableGuestId();
          if (guestId) {
            mergeGuestCartIntoAccount(String(sessionUser._id), guestId);
          }

          if (active) setSessionVerified(true);
        } catch (error) {
          console.error("Vérification de session impossible :", error);
          removeStoredUser();
          if (active) window.location.replace("/login");
        }
      };

      verifySession();

      return () => {
        active = false;
      };
    }, [userId]);

    useEffect(() => {







  const loadAvatar = async () => {
    if (!isValidObjectId(userId)) return;

    try {
      const res = await api.get(`/users/${userId}`);
      setProfileImage(
        typeof res.data?.avatar === "string" ? res.data.avatar : ""
      );
    } catch (err) {
      console.error("Erreur de chargement de l'avatar :", err);
    }
  };

  loadAvatar();







}, [userId]);







useEffect(() => {







  const loadMessages = async () => {







    try {







      const currentUser = getStoredUser();

      const currentUserId = currentUser?._id ? String(currentUser._id) : "";







      if (!currentUserId || !isValidObjectId(currentUserId)) {



        setUnreadCount(0);



        return;



      }







      const res =



        await api.get(



          "/messages",



          {



            params: {



              userId:



                currentUserId,



            },



          }



        );







      const messages =



        Array.isArray(res.data)



          ? res.data



          : [];







      const unread =



        messages.filter(



          (msg) => {







            const alreadyRead =



              (msg.readBy || [])



                .map(String)



                .includes(



                  String(



                    currentUserId



                  )



                );







            return !alreadyRead;







          }



        );







      setUnreadCount(



        unread.length



      );







    } catch (err) {







      console.log(



        "Erreur compteur messages:",



        err



      );







      setUnreadCount(0);







    }







  };







  loadMessages();  







  const loadOrders = async () => {







  try {







    const user = getStoredUser();







    const res = await api.get(



      `/my-orders/${userId}`



    );







    const orders = res.data;







    setPendingOrders(



      orders.filter(



        (o) => o.status === "En attente"



      ).length



    );







    setShippedOrders(



      orders.filter(



        (o) => o.status === "En livraison"



      ).length



    );







    setDeliveredOrders(



      orders.filter(



        (o) => o.status === "Livrée"



      ).length



    );







    setCancelledOrders(



      orders.filter(



        (o) => o.status === "Annulée"



      ).length



    );







  } catch (err) {







    console.log(err);







  }







};







loadOrders();







}, []);







  const quickActions = [



  {



    icon: <FaHeart />,



    title: "Favoris",



    path: "/favorites",



  },







  {



    icon: <FaBoxOpen />,



    title: "Commandes",



    path: "/my-orders",



  },







  {



    icon: <FaGift />,



    title: "Coupons",



    path: "/coupons",



  },







  {



    icon: <FaComments />,



    title: "Messages",



    path: "/messages",



  },



];







const orders = [



  {



    icon: <FaClock />,



    title: "En attente",



    count: pendingOrders,



    path: "/orders/pending",



  },







  {



    icon: <FaTruck />,



    title: "En livraison",



    count: shippedOrders,



    path: "/orders/shipped",



  },







  {



    icon: <FaCheckCircle />,



    title: "Livrée",



    count: deliveredOrders,



    path: "/orders/delivered",



  },







  {



    icon: <FaTimesCircle />,



    title: "Annulées",



    count: cancelledOrders,



    path: "/orders/cancelled",



  },



];







const features = [



  {



    icon: <FaMapMarkerAlt />,



    title: "Adresse",



    path: "/address",



  },







  {



    icon: <FaCreditCard />,



    title: "Paiement",



    path: "/payment",



  },







  {



    icon: <FaComments />,



    title: "Communauté",



    path: "/community",



},







  {



    icon: <FaBullseye />,



    title: "Promotions",



    path: "/promotions",



  },



];







if (!sessionVerified) {
  return null;
}

return (







  <div

    style={{
      minHeight: "100vh",







      background:



        "var(--season-page, #f8fafc)",







      paddingBottom: "110px",







      overflowX: "hidden",



    }}



  >
    {/* Palette saisonnière via les variables globales ; effets réalistes à ajouter dans une étape ultérieure. */}








    {/* HEADER */}







    <div



      style={{



        background:



          "linear-gradient(135deg,var(--season-primary, #4f46e5),var(--season-secondary, #7c3aed))",







        padding: "14px 16px 22px",







        borderBottomLeftRadius: "28px",







        borderBottomRightRadius: "28px",







        color: "white",







        boxShadow:



          "var(--season-button-shadow, 0 12px 30px rgba(79,70,229,0.25))",







        position: "relative",







        overflow: "hidden",



      }}



    >







      {/* Décoration */}







      <div



        style={{



          position: "absolute",







          top: "-40px",







          right: "-30px",







          width: "110px",







          height: "110px",







          borderRadius: "50%",







          background:



            "rgba(255,255,255,0.08)",



        }}



      />







      <div



        style={{



          position: "absolute",







          bottom: "-35px",







          left: "-25px",







          width: "85px",







          height: "85px",







          borderRadius: "50%",







          background:



            "rgba(255,255,255,0.05)",



        }}



      />







      <div



        style={{



          display: "flex",







          justifyContent:



            "space-between",







          alignItems: "center",







          position: "relative",







          zIndex: 2,



        }}



      >







        <div



  style={{



    display: "flex",







    alignItems: "center",







    gap: "10px",







    flex: 1,







    minWidth: 0,



  }}



>







<label



  onClick={(e) => {







    if (profileImage) {







      e.preventDefault();







      e.stopPropagation();







      setShowPhotoModal(



        true



      );







      return;



    }







  }}







  style={{



    cursor: "pointer",



    position: "relative",



    flexShrink: 0,



  }}



>







 <input



  ref={fileInputRef}







  id="profileInput"







  type="file"







  accept="image/*"







  style={{



    display: "none",



  }}







  onChange={async (e) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    const maxFileSize = 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      alert("Format d’image non autorisé. Utilisez JPG, PNG, WEBP ou GIF.");
      input.value = "";
      return;
    }

    if (file.size > maxFileSize) {
      alert("La photo ne doit pas dépasser 5 Mo.");
      input.value = "";
      return;
    }

    const currentUser = getStoredUser();
    const currentUserId = currentUser?._id ? String(currentUser._id) : "";

    if (!currentUserId || !isValidObjectId(currentUserId) || currentUserId !== userId) {
      removeStoredUser();
      window.location.replace("/login");
      input.value = "";
      return;
    }

    try {
      const compressedAvatar = await compressProfileImage(file);
      const saved = await api.put(`/users/${userId}/avatar`, {
        avatar: compressedAvatar,
      });

      // N'afficher la nouvelle photo qu'après confirmation du serveur.
      let confirmedAvatar = saved?.data?.avatar;
      if (typeof confirmedAvatar !== "string" || !confirmedAvatar) {
        const refreshed = await api.get(`/users/${userId}`);
        confirmedAvatar = refreshed?.data?.avatar;
      }

      if (typeof confirmedAvatar !== "string" || !confirmedAvatar) {
        throw new Error("Le serveur n'a pas confirmé l'enregistrement de la photo.");
      }

      setProfileImage(confirmedAvatar);
      alert("Photo de profil enregistrée avec succès.");
    } catch (err) {
      console.error("Erreur d'enregistrement de l'avatar :", err);
      alert(
        err?.response?.data?.message ||
        err?.message ||
        "Impossible d'enregistrer la photo. Réessayez."
      );
    } finally {
      input.value = "";
    }
  }}



/>







  <div



  style={{



    width: "58px",







    height: "58px",







    borderRadius: "50%",







    overflow: "hidden",







    background:



      "rgba(255,255,255,0.15)",







    display: "flex",







    justifyContent:



      "center",







    alignItems:



      "center",







    fontSize: "24px",







    border:



      "3px solid rgba(255,255,255,0.35)",







    boxShadow:



      "0 12px 30px rgba(0,0,0,0.18)",







    backdropFilter:



      "blur(10px)",



  }}



>







    {profileImage ? (







      <img



        src={profileImage}







         alt=""







        style={{



          width: "100%",







          height: "100%",







          objectFit: "cover",



        }}



      />







    ) : (







  <FaUserCircle



    style={{



      fontSize: "32px",







      color:



        "rgba(255,255,255,0.9)",



    }}



  />







)}







  </div>







</label>







           <div



  style={{



    flex: 1,



    minWidth: 0,



  }}



>







  <div

    style={{



      display: "flex",



      alignItems: "center",



      gap: "6px",



      marginBottom: "4px",



    }}



  >







    <h2



      style={{



        margin: 0,



        fontSize: "17px",



        fontWeight: "800",



        color: "#fff",



        whiteSpace: "nowrap",



        overflow: "hidden",



        textOverflow: "ellipsis",



        letterSpacing: "-0.3px",



      }}



    >



      {user.name}



    </h2>







    <span
      title="Compte vérifié par KONAN SHOPPING"
      aria-label="Compte vérifié"
      role="img"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "19px",
        height: "19px",
        flexShrink: 0,
        filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.18))",
        verticalAlign: "middle",
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width="19"
        height="19"
        aria-hidden="true"
        style={{ display: "block" }}
      >
        <path
          fill="#1877F2"
          d="M12 1.1l2.15 1.52 2.62-.1 1.2 2.34 2.43 1 .1 2.62L22 12l-1.5 2.15.1 2.62-2.34 1.2-1 2.43-2.62.1L12 22l-2.15-1.5-2.62.1-1.2-2.34-2.43-1-.1-2.62L2 12l1.5-2.15-.1-2.62 2.34-1.2 1-2.43 2.62-.1L12 1.1z"
        />
        <path
          d="m7.6 12.2 2.8 2.8 6-6"
          fill="none"
          stroke="#fff"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>







  </div>







  <p



    style={{



      margin: 0,



      fontSize: "12px",



      color: "rgba(255,255,255,0.85)",



      whiteSpace: "nowrap",



      overflow: "hidden",



      textOverflow: "ellipsis",



      fontWeight: "500",



    }}



  >



    {user.email}



  </p>







</div>



</div>







<button



  onClick={() =>



    navigate("/message")



  }







  style={{



    position: "relative",







    border:



      "1px solid rgba(255,255,255,0.15)",







    background:



      "rgba(255,255,255,0.12)",







    backdropFilter:



      "blur(12px)",







    WebkitBackdropFilter:



      "blur(12px)",







    width: "38px",







    height: "38px",







    borderRadius: "12px",







    color: "#fff",







    cursor: "pointer",







    display: "flex",







    justifyContent: "center",







    alignItems: "center",







    boxShadow:



      "0 6px 18px rgba(0,0,0,0.12)",







    flexShrink: 0,







    marginRight: "8px",







    transition:



      "all 0.25s ease",



  }}







  onMouseEnter={(e) => {







    e.currentTarget.style.transform =



      "translateY(-2px)";







  }}







  onMouseLeave={(e) => {







    e.currentTarget.style.transform =



      "translateY(0)";







  }}



>







  <FaEnvelope



    style={{



      fontSize: "15px",



    }}



  />







  <span



    style={{



      position: "absolute",







      top: "-4px",







      right: "-4px",







      minWidth: "16px",







      height: "16px",







      borderRadius: "999px",







      background:



        "rgba(255,255,255,0.25)",







      backdropFilter:



        "blur(10px)",







      border:



        "1px solid rgba(255,255,255,0.25)",







      color: "#fff",







      fontSize: "9px",







      fontWeight: "700",







      display: "flex",







      justifyContent: "center",







      alignItems: "center",



    }}



  >



    {unreadCount}



  </span>







</button>







    <button



  onClick={() =>



    setShowLogoutModal(



      true



    )



  }







  style={{



    border: "1px solid rgba(255,255,255,0.15)",







    background:



      "rgba(255,255,255,0.12)",







    backdropFilter:



      "blur(12px)",







    WebkitBackdropFilter:



      "blur(12px)",







    width: "38px",







    height: "38px",







    borderRadius: "12px",







    color: "#fff",







    fontSize: "15px",







    cursor: "pointer",







    display: "flex",







    justifyContent: "center",







    alignItems: "center",







    boxShadow:



      "0 6px 18px rgba(0,0,0,0.12)",







    flexShrink: 0,







    transition:



      "all 0.25s ease",



  }}







  onMouseEnter={(e) => {







    e.currentTarget.style.transform =



      "translateY(-2px)";







  }}







  onMouseLeave={(e) => {







    e.currentTarget.style.transform =



      "translateY(0)";







  }}



>







  <i



    className="fa-solid fa-right-from-bracket"



    style={{



      fontSize: "15px",



    }}



  />







</button>



</div>



</div>







      {/* QUICK ACTIONS */}







<div



  style={{



    display: "grid",







    gridTemplateColumns:



      "repeat(4,1fr)",







    gap: "10px",







    padding: "16px",







    marginTop: "-12px",



  }}



>







  {quickActions.map(



    (item, index) => (







      <div



        key={index}







        onClick={() =>



          navigate(item.path)



        }







        onTouchStart={(e) => {







          e.currentTarget.style.transform =



            "scale(0.97)";







        }}







        onTouchEnd={(e) => {







          e.currentTarget.style.transform =



            "scale(1)";







        }}







        style={{



          background:



            "var(--season-surface, rgba(255,255,255,0.95))",







          borderRadius: "20px",







          padding: "16px 10px",







          display: "flex",







          flexDirection: "column",







          alignItems: "center",







          justifyContent:



            "center",







          gap: "8px",







          cursor: "pointer",







          border:



            "1px solid var(--season-border, rgba(99,102,241,0.12))",







          boxShadow:



            "0 10px 25px rgba(0,0,0,0.06)",







          backdropFilter:



            "blur(10px)",







          minHeight: "95px",







          transition:



            "all 0.25s ease",



        }}



      >







        <div



          style={{



            width: "42px",







            height: "42px",







            borderRadius: "14px",







            background:



              "linear-gradient(135deg,var(--season-glow, #ede9fe),var(--season-surface, #ddd6fe))",







            display: "flex",







            justifyContent:



              "center",







            alignItems:



              "center",







            fontSize: "18px",







            color: "var(--season-primary, #5b3cc4)",







            boxShadow:



              "var(--season-button-shadow, 0 6px 15px rgba(91,60,196,0.15))",



          }}



        >



          {item.icon}



        </div>







        <span



          style={{



            fontSize: "12px",







            fontWeight: "700",







            color: "var(--season-text, #111827)",







            textAlign: "center",







            lineHeight: "1.3",



          }}



        >



          {item.title}



        </span>







      </div>







    )



  )}







</div>







{/* MES COMMANDES */}







<div



  style={{



    background:



      "var(--season-surface, rgba(255,255,255,0.95))",







    margin: "0 16px",







    borderRadius: "24px",







    padding: "18px",







    border:



      "1px solid var(--season-border, rgba(99,102,241,0.12))",







    boxShadow:



      "0 10px 25px rgba(0,0,0,0.06)",







    backdropFilter:



      "blur(10px)",



  }}



>







  <div



    style={{



      display: "flex",







      justifyContent:



        "space-between",







      alignItems: "center",







      marginBottom: "18px",



    }}



  >







    <h2



      style={{



        margin: 0,







        fontSize: "18px",







        fontWeight: "800",







        color: "var(--season-text, #111827)",



      }}



    >



      Mes commandes



    </h2>







    <Link



      to="/my-orders"







      style={{



        textDecoration:



          "none",







        color: "var(--season-primary, #5b3cc4)",







        fontWeight: "700",







        fontSize: "13px",



      }}



    >



      Voir tout



    </Link>







  </div>







  <div



    style={{



      display: "grid",







      gridTemplateColumns:



        "repeat(4,1fr)",







      gap: "10px",



    }}



  >







    {orders.map((item, index) => (







      <div



        key={index}







        onClick={() =>



          navigate(item.path)



        }







        onTouchStart={(e) => {







          e.currentTarget.style.transform =



            "scale(0.97)";







        }}







        onTouchEnd={(e) => {







          e.currentTarget.style.transform =



            "scale(1)";







        }}







        style={{



          display: "flex",







          flexDirection: "column",







          alignItems: "center",







          justifyContent:



            "center",







          gap: "8px",







          padding: "12px 6px",







          cursor: "pointer",







          borderRadius: "16px",







          transition:



            "all 0.25s ease",



        }}



      >







        <div



  style={{



    position: "relative",







    width: "42px",



    height: "42px",







    borderRadius: "14px",







    background:



      "linear-gradient(135deg,var(--season-glow, #ede9fe),var(--season-surface, #ddd6fe))",







    display: "flex",







    justifyContent: "center",







    alignItems: "center",







    fontSize: "18px",







    color: "var(--season-primary, #5b3cc4)",







    boxShadow:



      "var(--season-button-shadow, 0 6px 15px rgba(91,60,196,0.15))",



  }}



>







  {item.icon}







  <span



    style={{



      position: "absolute",







      top: "-5px",







      right: "-5px",







      minWidth: "18px",







      height: "18px",







      borderRadius: "999px",







      background:



        "rgba(255,255,255,0.25)",







      backdropFilter:



        "blur(10px)",







      WebkitBackdropFilter:



        "blur(10px)",







      border:



        "1px solid rgba(255,255,255,0.35)",







      color: "var(--season-primary, #5b3cc4)",







      fontSize: "10px",







      fontWeight: "800",







      display: "flex",







      justifyContent: "center",







      alignItems: "center",







      boxShadow:



        "var(--season-button-shadow, 0 4px 10px rgba(91,60,196,0.15))",



    }}



  >



    {item.count}



  </span>







</div>







        <span



          style={{



            fontSize: "11px",







            color: "var(--season-muted, #4b5563)",







            textAlign: "center",







            fontWeight: "600",







            lineHeight: "1.3",



          }}



        >



          {item.title}



        </span>







      </div>







    ))}







  </div>







</div>







    {/* IA SECTION */}







<div



  style={{



    margin: "16px",







    background:



      "linear-gradient(135deg,var(--season-primary, rgba(96,165,250,0.95)),var(--season-secondary, rgba(59,130,246,0.88)))",







    backdropFilter:



      "blur(20px)",







    WebkitBackdropFilter:



      "blur(20px)",







    border:



      "1px solid rgba(255,255,255,0.25)",







    borderRadius: "22px",







    padding: "16px",







    color: "#fff",







    position: "relative",







    overflow: "hidden",







    boxShadow:



      "0 12px 30px rgba(59,130,246,0.20)",



  }}



>







  {/* Décoration */}







  <div



    style={{



      position: "absolute",







      top: "-35px",







      right: "-35px",







      width: "90px",







      height: "90px",







      borderRadius: "50%",







      background:



        "rgba(255,255,255,0.12)",



    }}



  />







  <div



    style={{



      position: "absolute",







      bottom: "-30px",







      left: "-30px",







      width: "70px",







      height: "70px",







      borderRadius: "50%",







      background:



        "rgba(255,255,255,0.08)",



    }}



  />







  <div



    style={{



      display: "flex",







      alignItems: "center",







      gap: "10px",







      marginBottom: "10px",







      position: "relative",







      zIndex: 2,



    }}



  >







    <div



      style={{



        width: "40px",







        height: "40px",







        borderRadius: "12px",







        background:



          "rgba(255,255,255,0.18)",







        display: "flex",







        justifyContent:



          "center",







        alignItems:



          "center",



      }}



    >







      <FaRobot



        style={{



          fontSize: "18px",



        }}



      />







    </div>







    <div>







      <h2



        style={{



          margin: 0,







          fontSize: "16px",







          fontWeight: "800",



        }}



      >



        IA Konan Shopping



      </h2>







      <span



        style={{



          fontSize: "11px",







          opacity: 0.9,



        }}



      >



        Assistant intelligent



      </span>







    </div>







  </div>







  <p



    style={{



      fontSize: "12px",







      lineHeight: "1.6",







      marginBottom: "14px",







      opacity: 0.95,







      position: "relative",







      zIndex: 2,



    }}



  >



    Découvrez des recommandations



    personnalisées selon vos goûts,



    vos recherches et vos achats.



  </p>







  <button



    onClick={() =>



      navigate("/ai")



    }







    style={{



      border: "none",







      background:



        "var(--season-surface, rgba(255,255,255,0.95))",







      color: "var(--season-primary, #2563eb)",







      height: "40px",







      padding: "0 14px",







      borderRadius: "12px",







      fontWeight: "800",







      fontSize: "12px",







      cursor: "pointer",







      display: "flex",







      alignItems: "center",







      gap: "8px",







      position: "relative",







      zIndex: 2,







      boxShadow:



        "0 6px 15px rgba(255,255,255,0.20)",



    }}



  >







    <FaRobot />







    Explorer l'IA







    <FaArrowRight />







  </button>







</div>







      {/* FEATURES */}







<div



  style={{



    background:



      "var(--season-surface, rgba(255,255,255,0.95))",







    margin: "0 16px",







    borderRadius: "24px",







    padding: "18px",







    border:



      "1px solid var(--season-border, rgba(99,102,241,0.12))",







    boxShadow:



      "0 10px 25px rgba(0,0,0,0.06)",







    backdropFilter:



      "blur(10px)",



  }}



>







  <div



    style={{



      display: "flex",







      justifyContent:



        "space-between",







      alignItems: "center",







      marginBottom: "18px",



    }}



  >







    <h2



      style={{



        margin: 0,







        fontSize: "18px",







        fontWeight: "800",







        color: "var(--season-text, #111827)",



      }}



    >



      Plus de fonctionnalités



    </h2>







  </div>







  <div



    style={{



      display: "grid",







      gridTemplateColumns:



        "repeat(4,1fr)",







      gap: "10px",



    }}



  >







    {features.map(



      (item, index) => (







        <div



          key={index}







          onClick={() =>



            navigate(item.path)



          }







          onTouchStart={(e) => {







            e.currentTarget.style.transform =



              "scale(0.97)";







          }}







          onTouchEnd={(e) => {







            e.currentTarget.style.transform =



              "scale(1)";







          }}







          style={{



            display: "flex",







            flexDirection:



              "column",







            alignItems:



              "center",







            justifyContent:



              "center",







            gap: "8px",







            cursor: "pointer",







            padding: "12px 6px",







            borderRadius: "16px",







            transition:



              "all 0.25s ease",



          }}



        >







          <div



            style={{



              width: "42px",







              height: "42px",







              borderRadius: "14px",







              background:



                "linear-gradient(135deg,var(--season-glow, #dbeafe),var(--season-surface, #bfdbfe))",







              display: "flex",







              justifyContent:



                "center",







              alignItems:



                "center",







              fontSize: "18px",







              color: "var(--season-primary, #2563eb)",







              boxShadow:



                "var(--season-button-shadow, 0 6px 15px rgba(37,99,235,0.15))",



            }}



          >



            {item.icon}



          </div>







          <span



            style={{



              fontSize: "11px",







              textAlign: "center",







              color: "var(--season-muted, #374151)",







              fontWeight: "600",







              lineHeight: "1.3",



            }}



          >



            {item.title}



          </span>







        </div>







      )



    )}







  </div>







</div>







     {showPhotoModal && (







  <div



    onClick={() =>



      setShowPhotoModal(false)



    }







    style={{



      position: "fixed",



      inset: 0,







      background:



        "rgba(0,0,0,0.35)",







      backdropFilter:



        "blur(10px)",







      WebkitBackdropFilter:



        "blur(10px)",







      display: "flex",







      justifyContent:



        "center",







      alignItems:



        "center",







      zIndex: 9999,







      padding: "20px",



    }}



  >







    <div



      onClick={(e) =>



        e.stopPropagation()



      }







      style={{



        width: "82%",







        maxWidth: "260px",







        background:



          "var(--season-surface, rgba(255,255,255,0.95))",







        backdropFilter:



          "blur(20px)",







        WebkitBackdropFilter:



          "blur(20px)",







        border:



          "1px solid rgba(255,255,255,0.45)",







        borderRadius: "20px",







        padding: "16px 14px",







        textAlign: "center",







        boxShadow:



          "0 15px 40px rgba(0,0,0,0.15)",



      }}



    >







      <div



        style={{



          width: "50px",







          height: "50px",







          margin: "0 auto 12px",







          borderRadius: "50%",







          background:



            "var(--season-glow, rgba(79,70,229,0.12))",







          display: "flex",







          justifyContent:



            "center",







          alignItems:



            "center",



        }}



      >







        <FaUserCircle



          style={{



            color: "var(--season-primary, #4f46e5)",







            fontSize: "26px",



          }}



        />







      </div>







      <h3



        style={{



          margin: 0,







          fontSize: "16px",







          fontWeight: "800",







          color: "var(--season-text, #0f172a)",



        }}



      >



        Photo de profil



      </h3>







      <p



        style={{



          marginTop: "8px",







          marginBottom: "14px",







          fontSize: "12px",







          lineHeight: "1.5",







          color: "var(--season-muted, #374151)",







          fontWeight: "500",



        }}



      >



        Gérez votre photo de profil



        Konan Shopping.



      </p>







      <button



        onClick={() => {







          fileInputRef.current?.click();







          setShowPhotoModal(



            false



          );







        }}







        style={{



          width: "100%",







          height: "40px",







          border: "none",







          borderRadius: "12px",







          background:



            "linear-gradient(135deg,var(--season-primary, #4f46e5),var(--season-secondary, #4338ca))",







          color: "#fff",







          fontWeight: "700",







          fontSize: "12px",







          cursor: "pointer",







          marginBottom: "8px",







          display: "flex",







          alignItems: "center",







          justifyContent:



            "center",







          gap: "6px",







          boxShadow:



            "0 8px 20px rgba(79,70,229,0.25)",



        }}



      >







        <FaCamera />







        Modifier la photo







      </button>







      <button



       onClick={async () => {
  try {
    await api.put(`/users/${userId}/avatar`, { avatar: "" });
    setProfileImage("");
    setShowPhotoModal(false);
  } catch (err) {
    console.error("Erreur de suppression de l'avatar :", err);
    alert(
      err?.response?.data?.message ||
      "Impossible de supprimer la photo. Réessayez."
    );
  }
}}







        style={{



          width: "100%",







          height: "40px",







          border: "none",







          borderRadius: "12px",







          background:



            "linear-gradient(135deg,#ef4444,#dc2626)",







          color: "#fff",







          fontWeight: "700",







          fontSize: "12px",







          cursor: "pointer",







          marginBottom: "8px",







          display: "flex",







          alignItems: "center",







          justifyContent:



            "center",







          gap: "6px",







          boxShadow:



            "0 8px 20px rgba(239,68,68,0.25)",



        }}



      >







        <FaTrash />







        Supprimer la photo







      </button>







    </div>







  </div>







)}







{showLogoutModal && (







  <div



    onClick={() =>



      setShowLogoutModal(



        false



      )



    }







    style={{



      position: "fixed",



      inset: 0,







      background:



        "rgba(0,0,0,0.35)",







      backdropFilter:



        "blur(12px)",







      WebkitBackdropFilter:



        "blur(12px)",







      display: "flex",







      justifyContent:



        "center",







      alignItems:



        "center",







      zIndex: 9999,







      padding: "20px",



    }}



  >







    <div



      onClick={(e) =>



        e.stopPropagation()



      }







      style={{



        width: "88%",







        maxWidth: "290px",







        background:



          "var(--season-surface, rgba(255,255,255,0.92))",







        backdropFilter:



          "blur(25px)",







        WebkitBackdropFilter:



          "blur(25px)",







        border:



          "1px solid rgba(255,255,255,0.45)",







        borderRadius: "24px",







        padding: "20px 18px",







        textAlign: "center",







        boxShadow:



          "0 20px 50px rgba(0,0,0,0.18)",



      }}



    >







      <div



        style={{



          width: "58px",







          height: "58px",







          margin: "0 auto 14px",







          borderRadius: "50%",







          background:



            "rgba(239,68,68,0.12)",







          display: "flex",







          justifyContent:



            "center",







          alignItems:



            "center",



        }}



      >







        <FaExclamationTriangle



          style={{



            color: "#ef4444",







            fontSize: "24px",



          }}



        />







      </div>







      <h3



        style={{



          margin: 0,







          fontSize: "18px",







          fontWeight: "800",







          color: "var(--season-text, #0f172a)",



        }}



      >



        Déconnexion



      </h3>







      <p



        style={{



          marginTop: "10px",







          fontSize: "13px",







          lineHeight: "1.6",







          color: "var(--season-muted, #374151)",







          fontWeight: "500",



        }}



      >



        Voulez-vous vraiment vous



        déconnecter de votre compte



        Konan Shopping ?



      </p>







      <div



        style={{



          display: "flex",







          gap: "10px",







          marginTop: "18px",



        }}



      >







        <button



          onClick={() =>



            setShowLogoutModal(



              false



            )



          }







          style={{



            flex: 1,







            height: "42px",







            border:



              "1px solid #e5e7eb",







            borderRadius: "14px",







            background:



              "var(--season-surface, #ffffff)",







            color: "var(--season-text, #111827)",







            fontWeight: "700",







            fontSize: "13px",







            cursor: "pointer",







            display: "flex",







            justifyContent:



              "center",







            alignItems:



              "center",







            gap: "6px",



          }}



        >







          <FaTimes />







          Non







        </button>







        <button



          onClick={logout}







          style={{



            flex: 1,







            height: "42px",







            border: "none",







            borderRadius: "14px",







            background:



              "linear-gradient(135deg,#ef4444,#dc2626)",







            color: "#fff",







            fontWeight: "700",







            fontSize: "13px",







            cursor: "pointer",







            display: "flex",







            justifyContent:



              "center",







            alignItems:



              "center",







            gap: "6px",







            boxShadow:



              "0 8px 20px rgba(239,68,68,0.25)",



          }}



        >







          <FaSignOutAlt />







          Oui







        </button>







      </div>







    </div>







  </div>







)}







{/* ================= FOOTER PREMIUM ================= */}







<div



  style={{



    marginTop: "30px",







    background: "var(--season-surface, #FFFFFF)",







    borderTop: "1px solid #E5E7EB",







    borderRadius:



      window.innerWidth < 768



        ? "18px 18px 0 0"



        : "24px 24px 0 0",







    padding:



      window.innerWidth < 768



        ? "18px 14px"



        : "30px 28px",







    boxShadow:



      "0 -4px 20px rgba(0,0,0,.04)",



  }}



>







  {/* LOGO */}







  <div



    style={{



      display: "flex",



      justifyContent: "center",



      alignItems: "center",



      gap: "10px",



      marginBottom: "10px",



    }}



  >







    <img



      src="/logo.jpg"



      alt="Konan Shopping"







      style={{



        width:



          window.innerWidth < 768



            ? "34px"



            : "42px",







        height:



          window.innerWidth < 768



            ? "34px"



            : "42px",







        borderRadius: "10px",







        objectFit: "cover",







        boxShadow:



          "0 4px 12px rgba(0,0,0,.08)",



      }}



    />







    <h2



      translate="no"



      style={{



        margin: 0,







        fontSize:



          window.innerWidth < 768



            ? "17px"



            : "21px",







        fontWeight: "900",







        color: "var(--season-text, #111827)",



      }}



    >



      KONAN SHOPPING



    </h2>







  </div>







  {/* DESCRIPTION */}







  <p



    style={{



      textAlign: "center",







      color: "var(--season-muted, #6B7280)",







      fontSize:



        window.innerWidth < 768



          ? "12px"



          : "13px",







      lineHeight: "20px",







      maxWidth: "500px",







      margin: "0 auto 18px auto",



    }}



  >



    Votre boutique en ligne de confiance au Cameroun.



    Paiement uniquement à la livraison, produits



    soigneusement sélectionnés et livraison rapide.



  </p>







{/* ================= LIENS ================= */}







<div



  style={{



    display: "flex",



    justifyContent: "center",



    alignItems: "center",



    flexWrap: "wrap",



    gap: window.innerWidth < 768 ? "16px" : "28px",



    marginBottom: "20px",



  }}



>







  <Link



    to="/privacy-policy"



    style={{



      display: "flex",



      alignItems: "center",



      gap: "6px",



      textDecoration: "none",



      color: "var(--season-primary, #4B2E83)",



      fontWeight: "700",



      fontSize: window.innerWidth < 768 ? "12px" : "13px",



      whiteSpace: "nowrap",



      transition: ".25s",



    }}



  >



    <FaShieldAlt



      style={{



        fontSize: "15px",



      }}



    />







    Politique



  </Link>







  <Link



    to="/conditions"



    style={{



      display: "flex",



      alignItems: "center",



      gap: "6px",



      textDecoration: "none",



      color: "var(--season-primary, #4B2E83)",



      fontWeight: "700",



      fontSize: window.innerWidth < 768 ? "12px" : "13px",



      whiteSpace: "nowrap",



      transition: ".25s",



    }}



  >



    <FaFileContract



      style={{



        fontSize: "15px",



      }}



    />







    Conditions



  </Link>







  <a



    href="https://wa.me/237694641329"



    target="_blank"



    rel="noreferrer"



    style={{



      display: "flex",



      alignItems: "center",



      gap: "6px",



      textDecoration: "none",



      color: "#16A34A",



      fontWeight: "700",



      fontSize: window.innerWidth < 768 ? "12px" : "13px",



      whiteSpace: "nowrap",



      transition: ".25s",



    }}



  >



    <FaWhatsapp



      style={{



        fontSize: "16px",



      }}



    />







    WhatsApp



  </a>







</div>







  {/* AVANTAGES */}







  <div



    style={{



      display: "flex",







      flexWrap: "wrap",







      justifyContent: "center",







      gap:



        window.innerWidth < 768



          ? "12px"



          : "22px",







      marginBottom: "18px",



    }}



  >







    <div



      style={{



        display: "flex",







        alignItems: "center",







        gap: "6px",







        color: "var(--season-muted, #374151)",







        fontWeight: "600",







        fontSize: "12px",



      }}



    >







      <FaTruck color="var(--season-primary, #4B2E83)" />







      Livraison rapide







    </div>







    <div



      style={{



        display: "flex",







        alignItems: "center",







        gap: "6px",







        color: "var(--season-muted, #374151)",







        fontWeight: "600",







        fontSize: "12px",



      }}



    >







      <FaLock color="var(--season-primary, #4B2E83)" />







      Paiement sécurisé







    </div>







    <div



      style={{



        display: "flex",







        alignItems: "center",







        gap: "6px",







        color: "var(--season-muted, #374151)",







        fontWeight: "600",







        fontSize: "12px",



      }}



    >







      <FaHeadset color="var(--season-primary, #4B2E83)" />







      Assistance 7j/7







    </div>







  </div>







  {/* LIGNE */}







  <div



    style={{



      height: "1px",







      background: "var(--season-border, #E5E7EB)",







      marginBottom: "14px",



    }}



  />







  {/* COPYRIGHT */}







  <p



    style={{



      margin: 0,







      textAlign: "center",







      color: "var(--season-muted, #9CA3AF)",







      fontSize: "11px",







      lineHeight: "18px",



    }}



  >



    © {new Date().getFullYear()}{" "}



    <b translate="no">



      KONAN SHOPPING CAMEROUN



    </b>







    <br />







    Tous droits réservés.



  </p>







</div>







    </div>







  );







}







export default Account;
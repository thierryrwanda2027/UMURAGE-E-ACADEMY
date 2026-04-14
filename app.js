import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
  getFirestore, doc, setDoc, getDoc, collection, getDocs,
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// ====== CONFIGURATION ======
const GEMINI_API_KEY = "AIzaSyBdlxMabNvY92LpvhY1nIR9O-B7yNC8fgo"; // <--- PUT YOUR GEMINI KEY HERE
const ADMIN_EMAIL = "thierryniyonkuru8@gmail.com";

const firebaseConfig = {
  apiKey: "AIzaSyAWhuAoKjFcdrJhlVwosN-mTOEcGr2R2XU",
  authDomain: "umurage-e-academy.firebaseapp.com",
  projectId: "umurage-e-academy",
  storageBucket: "umurage-e-academy.firebasestorage.app",
  messagingSenderId: "884322187740",
  appId: "1:884322187740:web:0611a6649fc1a97c9c7719"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
const authFeedback = document.getElementById("authFeedback");

// ====== NAVIGATION ======
function showView(viewId) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(viewId).classList.add("active");
}

// ====== AUTHENTICATION ======
document.getElementById("loginActionBtn").addEventListener("click", async () => {
  const email = document.getElementById("email").value;
  const pass = document.getElementById("password").value;
  authFeedback.innerText = "";
  if (!email || !pass) { authFeedback.innerText = "Enter email and password."; return; }
  try {
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (error) {
    authFeedback.innerText = "Login failed: Incorrect credentials.";
  }
});

document.getElementById("signUpActionBtn").addEventListener("click", async () => {
  const email = document.getElementById("email").value;
  const pass = document.getElementById("password").value;
  authFeedback.innerText = "";
  if (!email || !pass) { authFeedback.innerText = "Enter email and password."; return; }
  if (pass.length < 6) { authFeedback.innerText = "Password must be 6+ characters."; return; }
  try {
    await createUserWithEmailAndPassword(auth, email, pass);
  } catch (error) {
    authFeedback.innerText = "Sign Up failed: " + error.message;
  }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    document.getElementById("logoutBtn").classList.remove("hidden");

    if (user.email === ADMIN_EMAIL) {
      showView("adminSection");
      loadAdminData();
      return;
    }

    const docRef = doc(db, "users", user.uid);
    try {
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        await setDoc(docRef, { email: user.email, passedQuiz: false, isCertified: false });
        showView("vaultSection");
      } else {
        const data = docSnap.data();
        if (data.isCertified) {
          showView("certSection");
          generateCertificate(user.email);
        } else if (data.passedQuiz) {
          showView("simSection");
        } else {
          showView("vaultSection");
        }
      }
    } catch (e) {
      authFeedback.innerText = "Error loading profile. Check Firestore rules.";
    }
  } else {
    showView("loginSection");
    document.getElementById("logoutBtn").classList.add("hidden");
    currentUser = null;
  }
});

// ====== ADMIN DATA ======
async function loadAdminData() {
  const userList = document.getElementById("userList");
  userList.innerHTML = "<li>Loading users...</li>";
  try {
    const querySnapshot = await getDocs(collection(db, "users"));
    userList.innerHTML = "";
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      const statusClass = data.isCertified ? "status-certified" : "status-pending";
      const statusText = data.isCertified ? "Certified" : data.passedQuiz ? "Passed Quiz" : "Learning";
      userList.innerHTML += `<li><span>${data.email}</span><span class="status-badge ${statusClass}">${statusText}</span></li>`;
    });
  } catch (e) {
    userList.innerHTML = '<li class="error">Error loading users.</li>';
  }
}

// ====== GATE 2: QUIZ LOGIC ======
document.getElementById("startQuizBtn").addEventListener("click", () => showView("quizSection"));

document.getElementById("submitQuizBtn").addEventListener("click", async () => {
  const q1 = document.getElementById("q1").value;
  const q2 = document.getElementById("q2").value;
  const q3 = document.getElementById("q3").value;
  const q4 = document.getElementById("q4").value;
  const q5 = document.getElementById("q5").value;

  if (!q1 || !q2 || !q3 || !q4 || !q5) {
    document.getElementById("quizFeedback").innerText = "Please answer all questions.";
    return;
  }

  if (q1 === "correct" && q2 === "correct" && q3 === "correct" && q4 === "correct" && q5 === "correct") {
    await setDoc(doc(db, "users", currentUser.uid), { passedQuiz: true }, { merge: true });
    showView("simSection");
  } else {
    document.getElementById("quizFeedback").innerText = "Incorrect. You must score 100%.";
  }
});

// ====== GATE 3: GEMINI AI SIMULATOR ======
document.getElementById("sendMsgBtn").addEventListener("click", async () => {
  const input = document.getElementById("userInput").value;
  if (!input.trim()) return;

  const chatBox = document.getElementById("chatBox");
  chatBox.innerHTML += `<p class="user-msg"><strong>You:</strong> ${input}</p>`;
  document.getElementById("userInput").value = "";
  document.getElementById("simFeedback").innerText = "Eric is thinking...";
  chatBox.scrollTop = chatBox.scrollHeight;

  const prompt = `System: You are Eric, 19, from Kigali. You fear HIV clinic stigma. User says: "${input}". If empathetic, agree to go. If judgmental, pull away. Then output RAW JSON: {"empathyScore": [0-100], "passed": [true/false], "reply": "[your response]"}. NO markdown. NO text outside JSON.`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );

    const data = await response.json();
    const jsonString = data.candidates[0].content.parts[0].text.replace(/```json/g, "").replace(/```/g, "").trim();
    const aiResult = JSON.parse(jsonString);

    chatBox.innerHTML += `<p class="eric-msg"><strong>Eric:</strong> ${aiResult.reply}</p>`;
    document.getElementById("simFeedback").innerText = "";
    chatBox.scrollTop = chatBox.scrollHeight;

    if (aiResult.passed && aiResult.empathyScore >= 80) {
      await setDoc(doc(db, "users", currentUser.uid), { isCertified: true }, { merge: true });
      generateCertificate(currentUser.email);
      showView("certSection");
    } else if (aiResult.passed === false) {
      document.getElementById("simFeedback").innerText = `Failed. Empathy score: ${aiResult.empathyScore}. Try again.`;
    }
  } catch (error) {
    document.getElementById("simFeedback").innerText = "Error connecting to AI. Check API Key.";
  }
});

// ====== CERTIFICATE GENERATION ======
function generateCertificate(email) {
  const canvas = document.getElementById("certCanvas");
  const ctx = canvas.getContext("2d");
  
  ctx.fillStyle = "#F4F7F6"; ctx.fillRect(0, 0, 600, 400);
  ctx.fillStyle = "white"; ctx.fillRect(20, 20, 560, 360);
  ctx.strokeStyle = "#004C97"; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 580, 380);
  ctx.strokeStyle = "#28A745"; ctx.lineWidth = 2; ctx.strokeRect(24, 24, 552, 352);

  ctx.fillStyle = "#004C97"; ctx.font = 'bold 32px Arial'; ctx.textAlign = "center";
  ctx.fillText("UMURAGE E-ACADEMY", 300, 80);
  
  ctx.fillStyle = "#555"; ctx.font = '20px Arial';
  ctx.fillText("This certifies that", 300, 130);
  
  ctx.fillStyle = "#333"; ctx.font = "italic bold 28px Georgia";
  ctx.fillText(email, 300, 180);
  
  ctx.fillStyle = "#555"; ctx.font = '18px Arial';
  ctx.fillText("has successfully completed the requirements to be a", 300, 230);
  
  ctx.fillStyle = "#004C97"; ctx.font = 'bold 24px Arial';
  ctx.fillText("Certified Peer Health Educator", 300, 270);
  
  ctx.fillStyle = "#333"; ctx.font = '16px Arial';
  ctx.fillText(`Date: ${new Date().toLocaleDateString()}`, 150, 340);
  
  ctx.fillStyle = "#28A745"; ctx.font = 'bold 18px Arial';
  ctx.fillText("Principal Niyonkuru Thierry", 450, 330);
  
  ctx.beginPath(); ctx.moveTo(350, 340); ctx.lineTo(550, 340);
  ctx.strokeStyle = "#333"; ctx.lineWidth = 1; ctx.stroke();
}

document.getElementById("downloadCertBtn").addEventListener("click", () => {
  const canvas = document.getElementById("certCanvas");
  const link = document.createElement("a");
  link.download = "Umurage_Peer_Certificate.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
});
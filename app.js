import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword, // <-- ADD THIS
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

// ====== SIGN UP LOGIC ======
document.getElementById("signUpActionBtn").addEventListener("click", async () => {
  const email = document.getElementById("email").value;
  const pass = document.getElementById("password").value;
  
  if (!email || !pass) {
    alert("Please enter both an email and a password.");
    return;
  }
  
  try {
    // This creates the user in Firebase Auth
    await createUserWithEmailAndPassword(auth, email, pass);
    // Note: Firebase automatically logs the user in after creation.
    // The onAuthStateChanged listener will catch this and build their Firestore profile.
  } catch (error) {
    alert("Sign Up failed: " + error.message);
  }
});

// ====== CONFIGURATION ======
// TODO: Replace with your actual Firebase config
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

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

// TODO: Replace with your Gemini API Key
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";
const ADMIN_EMAIL = "thierryniyonkuru8@gmail.com";

let currentUser = null;

// ====== NAVIGATION LOGIC ======
function showView(viewId) {
  document
    .querySelectorAll(".view")
    .forEach((v) => v.classList.remove("active"));
  document.getElementById(viewId).classList.add("active");
}

// ====== AUTHENTICATION ======
document
  .getElementById("loginActionBtn")
  .addEventListener("click", async () => {
    const email = document.getElementById("email").value;
    const pass = document.getElementById("password").value;
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (error) {
      alert("Login failed: " + error.message);
    }
  });

document.getElementById("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout failed", error);
  }
});

onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    document.getElementById("logoutBtn").classList.remove("hidden");

    // ADMIN CHECK
    if (user.email === ADMIN_EMAIL) {
      showView("adminSection");
      loadAdminData();
      return;
    }

    // USER PROGRESS CHECK
    const docRef = doc(db, "users", user.uid);
    try {
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        await setDoc(docRef, {
          email: user.email,
          passedQuiz: false,
          isCertified: false,
        });
        showView("vaultSection");
      } else {
        const data = docSnap.data();
        if (data.isCertified) {
          showView("certSection");
          generateCertificate(user.email);
        } else if (data.passedQuiz) showView("simSection");
        else showView("vaultSection");
      }
    } catch (e) {
      console.error("Error fetching user data:", e);
      alert(
        "Error loading your profile. Please check your Firebase configuration.",
      );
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

    if (querySnapshot.empty) {
      userList.innerHTML = "<li>No users registered yet.</li>";
      return;
    }

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      const statusClass = data.isCertified
        ? "status-certified"
        : "status-pending";
      const statusText = data.isCertified
        ? "Certified"
        : data.passedQuiz
          ? "Passed Quiz"
          : "Learning";

      userList.innerHTML += `
                <li>
                    <span>${data.email}</span>
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </li>
            `;
    });
  } catch (e) {
    console.error("Error loading admin data:", e);
    userList.innerHTML =
      '<li class="error">Error loading users. Check Firestore rules and config.</li>';
  }
}

// ====== GATE 2: QUIZ LOGIC ======
document
  .getElementById("startQuizBtn")
  .addEventListener("click", () => showView("quizSection"));

document.getElementById("submitQuizBtn").addEventListener("click", async () => {
  const q1 = document.getElementById("q1").value;
  const q2 = document.getElementById("q2").value;
  const q3 = document.getElementById("q3").value;
  const q4 = document.getElementById("q4").value;
  const q5 = document.getElementById("q5").value;

  if (!q1 || !q2 || !q3 || !q4 || !q5) {
    document.getElementById("quizFeedback").innerText =
      "Please answer all questions.";
    return;
  }

  if (
    q1 === "correct" &&
    q2 === "correct" &&
    q3 === "correct" &&
    q4 === "correct" &&
    q5 === "correct"
  ) {
    try {
      await setDoc(
        doc(db, "users", currentUser.uid),
        { passedQuiz: true },
        { merge: true },
      );
      alert("Gate Passed! You are now entering the Simulator.");
      showView("simSection");
    } catch (e) {
      console.error("Error updating quiz status:", e);
      alert("Error saving progress. Check Firebase config.");
    }
  } else {
    document.getElementById("quizFeedback").innerText =
      "Incorrect. You must score 100%. Review the vault and try again.";
  }
});

// ====== GATE 3: GEMINI AI SIMULATOR ======
document.getElementById("sendMsgBtn").addEventListener("click", async () => {
  const input = document.getElementById("userInput").value;
  if (!input.trim()) return;

  const chatBox = document.getElementById("chatBox");

  chatBox.innerHTML += `<p class="user-msg"><strong>You:</strong> ${input}</p>`;
  document.getElementById("userInput").value = "";
  document.getElementById("simFeedback").innerText = "Eric is typing...";

  // Scroll to bottom
  chatBox.scrollTop = chatBox.scrollHeight;

  const prompt = `System: You are Eric, 19, from Kigali. You fear HIV clinic stigma. User says: "${input}". If empathetic and informative, agree to go. If judgmental, pull away. Then output RAW JSON: {"empathyScore": [0-100], "passed": [true/false], "reply": "[your in-character response]"}. NO markdown, NO text outside JSON.`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      },
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (!data.candidates || !data.candidates[0].content) {
      throw new Error("Invalid response format from Gemini API");
    }

    const jsonString = data.candidates[0].content.parts[0].text
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();
    let aiResult;

    try {
      aiResult = JSON.parse(jsonString);
    } catch (parseError) {
      console.error("Failed to parse AI response as JSON:", jsonString);
      throw new Error("AI did not return valid JSON.");
    }

    chatBox.innerHTML += `<p class="eric-msg"><strong>Eric:</strong> ${aiResult.reply}</p>`;
    document.getElementById("simFeedback").innerText = "";

    // Scroll to bottom
    chatBox.scrollTop = chatBox.scrollHeight;

    if (aiResult.passed && aiResult.empathyScore >= 80) {
      try {
        await setDoc(
          doc(db, "users", currentUser.uid),
          { isCertified: true },
          { merge: true },
        );
        alert("Simulation Passed! Generating Certificate.");
        generateCertificate(currentUser.email);
        showView("certSection");
      } catch (e) {
        console.error("Error saving certification:", e);
        alert(
          "You passed, but there was an error saving your status. Check Firebase config.",
        );
      }
    } else if (aiResult.passed === false) {
      document.getElementById("simFeedback").innerText =
        `Simulation failed. Empathy score: ${aiResult.empathyScore}. Try being more understanding.`;
    }
  } catch (error) {
    console.error("Gemini API Error:", error);
    document.getElementById("simFeedback").innerText =
      "Error connecting to AI. Make sure your GEMINI_API_KEY is correct.";
  }
});

// Allow Enter key to send message
document.getElementById("userInput").addEventListener("keypress", function (e) {
  if (e.key === "Enter") {
    document.getElementById("sendMsgBtn").click();
  }
});

// ====== CERTIFICATE GENERATION ======
function generateCertificate(email) {
  const canvas = document.getElementById("certCanvas");
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = "#F4F7F6";
  ctx.fillRect(0, 0, 600, 400);

  // Inner styling area
  ctx.fillStyle = "white";
  ctx.fillRect(20, 20, 560, 360);

  // Border
  ctx.strokeStyle = "#004C97";
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 580, 380);

  // Inner border
  ctx.strokeStyle = "#28A745";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 552, 352);

  // Text
  ctx.fillStyle = "#004C97";
  ctx.font = 'bold 32px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("UMURAGE E-ACADEMY", 300, 80);

  ctx.fillStyle = "#555";
  ctx.font = '20px "Segoe UI", Arial, sans-serif';
  ctx.fillText("This certifies that", 300, 130);

  ctx.fillStyle = "#333";
  ctx.font = "italic bold 28px Georgia, serif";
  ctx.fillText(email, 300, 180);

  ctx.fillStyle = "#555";
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText("has successfully completed the requirements to be a", 300, 230);

  ctx.fillStyle = "#004C97";
  ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText("Certified Peer Health Educator", 300, 270);

  ctx.fillStyle = "#333";
  ctx.font = '16px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Date: ${new Date().toLocaleDateString()}`, 150, 340);

  ctx.fillStyle = "#28A745";
  ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
  ctx.fillText("Principal Niyonkuru Thierry", 450, 330);

  // Signature line
  ctx.beginPath();
  ctx.moveTo(350, 340);
  ctx.lineTo(550, 340);
  ctx.strokeStyle = "#333";
  ctx.lineWidth = 1;
  ctx.stroke();
}

document.getElementById("downloadCertBtn").addEventListener("click", () => {
  const canvas = document.getElementById("certCanvas");
  const image = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.download = "Umurage_Peer_Certificate.png";
  link.href = image;
  link.click();
});

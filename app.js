
import { auth, db } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

// HTML Elements
const loginScreen = document.getElementById("loginScreen");
const dashboardScreen = document.getElementById("dashboardScreen");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const pageContent = document.getElementById("pageContent");

// Check required elements
if (
  !loginScreen ||
  !dashboardScreen ||
  !loginForm ||
  !loginMessage ||
  !loginBtn
) {
  console.error("Required HTML elements are missing.");
  throw new Error("Login screen elements not found.");
}

// LOGIN SYSTEM
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    loginMessage.textContent = "Please enter email and password.";
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "PLEASE WAIT...";
  loginMessage.textContent = "";

  try {
    await signInWithEmailAndPassword(auth, email, password);

    loginMessage.textContent = "Login successful!";

  } catch (error) {
    console.error("LOGIN ERROR:", error);

    loginMessage.textContent =
      (error.code || "Error") + " — " +
      (error.message || "Login failed.");

  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "LOGIN TO DASHBOARD";
  }
});

// AUTHENTICATION STATE
onAuthStateChanged(
  auth,
  (user) => {
    if (user) {
      loginScreen.hidden = true;
      dashboardScreen.hidden = false;
      console.log("Owner logged in:", user.email);
    } else {
      loginScreen.hidden = false;
      dashboardScreen.hidden = true;
      console.log("No user logged in.");
    }
  },
  (error) => {
    console.error("AUTH STATE ERROR:", error);
    loginMessage.textContent =
      "Authentication error: " + error.message;
  }
);

// LOGOUT SYSTEM
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await signOut(auth);
      console.log("Logged out successfully.");
    } catch (error) {
      console.error("LOGOUT ERROR:", error);
      alert("Logout failed: " + error.message);
    }
  });
}

// DASHBOARD NAVIGATION
const pages = {
  billing: {
    title: "Create New Bill",
    message: "Billing module coming next."
  },

  products: {
    title: "Manage Products",
    message: "Product management coming next."
  },

  history: {
    title: "Bill History",
    message: "Your bills will appear here."
  },

  reports: {
    title: "Sales Reports",
    message: "Your sales reports will appear here."
  }
};

document.querySelectorAll(".action-card").forEach((button) => {
  button.addEventListener("click", () => {
    const page = button.dataset.page;
    const selected = pages[page];

    if (!selected || !pageContent) return;

    pageContent.innerHTML = `
      <h2>${selected.title}</h2>
      <p>${selected.message}</p>
    `;
  });
});

console.log("PURGABHA BILLING APP loaded successfully.");

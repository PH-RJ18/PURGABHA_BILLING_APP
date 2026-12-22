
import { auth, db } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const loginScreen = document.getElementById("loginScreen");
const dashboardScreen = document.getElementById("dashboardScreen");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  loginBtn.disabled = true;
  loginBtn.textContent = "PLEASE WAIT...";
  loginMessage.textContent = "";

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } } catch (error) {
  console.error("LOGIN ERROR:", error);
  loginMessage.textContent = error.code + " — " + error.message;
}finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "LOGIN TO DASHBOARD";
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    loginScreen.hidden = true;
    dashboardScreen.hidden = false;
  } else {
    loginScreen.hidden = false;
    dashboardScreen.hidden = true;
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
});

const pageContent = document.getElementById("pageContent");

document.querySelectorAll(".action-card").forEach((button) => {
  button.addEventListener("click", () => {
    const page = button.dataset.page;

    const pages = {
      billing: ["Create New Bill", "Billing module coming next."],
      products: ["Manage Products", "Product management coming next."],
      history: ["Bill History", "Your bills will appear here."],
      reports: ["Sales Reports", "Your sales reports will appear here."]
    };

    const selected = pages[page];

    if (selected) {
      pageContent.innerHTML = `
        <h2>${selected[0]}</h2>
        <p>${selected[1]}</p>
      `;
    }
  });
});

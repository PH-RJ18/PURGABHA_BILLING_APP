
import { auth, db, storage } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  collection,
  addDoc,
  getDocs,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  serverTimestamp,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";

// ELEMENTS
const $ = (id) => document.getElementById(id);

let currentUser = null;
let products = [];
let bills = [];
let settings = {};
let cart = [];
let currentPage = "dashboard";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(Number(value || 0));

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);

function notify(message) {
  const toast = $("toast");
  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.style.display = "block";

  setTimeout(() => {
    toast.style.display = "none";
  }, 3000);
}

function confirmAction(message) {
  return window.confirm(message);
}

function getMRP(product) {
  return Number(product.mrp ?? product.price ?? 0);
}

function getRetail(product) {
  return Number(product.retailPrice ?? product.price ?? 0);
}

// LOGIN
$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  $("loginBtn").disabled = true;
  $("loginBtn").textContent = "PLEASE WAIT...";
  $("loginMessage").textContent = "";

  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );
  } catch (error) {
    console.error(error);
    $("loginMessage").textContent =
      `${error.code || "Error"}: ${error.message}`;
  } finally {
    $("loginBtn").disabled = false;
    $("loginBtn").textContent = "LOGIN TO DASHBOARD";
  }
});

if ($("logoutBtn")) {
  $("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
  });
}

// AUTH STATE
onAuthStateChanged(auth, async (user) => {
  currentUser = user;

  if (user) {
    $("loginScreen").hidden = true;
    $("dashboardScreen").hidden = false;

    try {
      await loadAllData();
      showPage("dashboard");
    } catch (error) {
      console.error(error);
      notify("Database error: " + error.message);
    }
  } else {
    $("loginScreen").hidden = false;
    $("dashboardScreen").hidden = true;
  }
});

// DATABASE
async function loadAllData() {
  const productSnapshot = await getDocs(
    collection(db, "products")
  );

  products = productSnapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));

  const billSnapshot = await getDocs(
    query(collection(db, "bills"), orderBy("createdAt", "desc"))
  );

  bills = billSnapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));

  const settingsSnapshot = await getDoc(
    doc(db, "settings", "store")
  );

  settings = settingsSnapshot.exists()
    ? settingsSnapshot.data()
    : {};

  updateDashboardStats();
}

function updateDashboardStats() {
  const today = new Date().toLocaleDateString("en-IN");

  const todayBills = bills.filter((bill) => bill.date === today);

  const sales = todayBills.reduce(
    (sum, bill) => sum + Number(bill.total || 0), 0
  );

  const pending = bills
    .filter((bill) => bill.paymentStatus === "Pending")
    .reduce((sum, bill) => sum + Number(bill.total || 0), 0);

  $("totalSales").textContent = money(sales);
  $("totalBills").textContent = todayBills.length;
  $("pendingPayments").textContent = money(pending);
  $("totalProducts").textContent = products.length;
}

// NAVIGATION
document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

function showPage(page) {
  currentPage = page;

  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  const titles = {
    dashboard: ["Dashboard", "Store overview"],
    billing: ["Create New Bill", "Prepare a customer invoice"],
    products: ["Products & Stock", "Manage your inventory"],
    history: ["Bill History", "View and manage transactions"],
    reports: ["Sales Reports", "Review store performance"],
    payment: ["Payment QR Settings", "Manage online payment QR"],
    printer: ["Printer Settings", "Choose your receipt layout"],
    settings: ["Business Settings", "Manage store information"]
  };

  const title = titles[page] || titles.dashboard;

  $("pageTitle").textContent = title[0];
  $("pageSubtitle").textContent = title[1];
  $("dashboardStats").hidden = page !== "dashboard";

  const renderers = {
    dashboard: renderDashboard,
    billing: renderBilling,
    products: renderProducts,
    history: renderHistory,
    reports: renderReports,
    payment: renderPayment,
    printer: renderPrinter,
    settings: renderSettings
  };

  renderers[page]();
}

// DASHBOARD
function renderDashboard() {
  $("pageContent").innerHTML = `
    <div class="welcome-card">
      <h2>Welcome to PURGABHA HOUSE RJ 18</h2>
      <p>Your billing and inventory workspace is ready.</p>
      <br>
      <button id="quickBill">CREATE NEW BILL</button>
    </div>
  `;

  $("quickBill").onclick = () => showPage("billing");
}

// PRODUCTS
function renderProducts(editing = null) {
  $("pageContent").innerHTML = `
    <h2>${editing ? "Edit Product" : "Add New Product"}</h2>

    <form id="productForm">
      <label>Product Name</label>
      <input id="productName" required placeholder="Product name"
        value="${escapeHTML(editing?.name || "")}">

      <label>SKU / Product Code</label>
      <input id="productSku" placeholder="Optional"
        value="${escapeHTML(editing?.sku || "")}">

      <label>MRP (₹)</label>
      <input id="productMRP" type="number" min="0.01"
        step="0.01" required
        value="${editing ? getMRP(editing) : ""}">

      <label>Retail / Selling Price (₹)</label>
      <input id="productRetail" type="number" min="0.01"
        step="0.01" required
        value="${editing ? getRetail(editing) : ""}">

      <label>Available Stock</label>
      <input id="productStock" type="number" min="0"
        step="1" required
        value="${editing ? Number(editing.stock || 0) : ""}">

      <button type="submit">
        ${editing ? "UPDATE PRODUCT" : "SAVE PRODUCT"}
      </button>

      ${editing ? `
        <button type="button" id="cancelEdit">CANCEL</button>
      ` : ""}
    </form>

    <br>
    <h2>Product Inventory</h2>
    <div id="productList"></div>
  `;

  $("productForm").onsubmit = (event) =>
    saveProduct(event, editing?.id);

  if (editing) {
    $("cancelEdit").onclick = () => renderProducts();
  }

  drawProducts();
}

async function saveProduct(event, productId = null) {
  event.preventDefault();

  const name = $("productName").value.trim();
  const sku = $("productSku").value.trim();
  const mrp = Number($("productMRP").value);
  const retailPrice = Number($("productRetail").value);
  const stock = Number($("productStock").value);

  if (
    !name ||
    !Number.isFinite(mrp) ||
    !Number.isFinite(retailPrice) ||
    mrp <= 0 ||
    retailPrice <= 0 ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    notify("Please enter valid product details.");
    return;
  }

  if (retailPrice > mrp) {
    if (!confirmAction("Retail price is higher than MRP. Continue?")) {
      return;
    }
  }

  const data = {
    name,
    sku,
    mrp,
    retailPrice,
    price: retailPrice,
    stock,
    updatedAt: serverTimestamp()
  };

  try {
    if (productId) {
      await updateDoc(doc(db, "products", productId), data);
      notify("Product updated successfully.");
    } else {
      await addDoc(collection(db, "products"), {
        ...data,
        createdAt: serverTimestamp()
      });
      notify("Product saved successfully.");
    }

    await loadAllData();
    renderProducts();
  } catch (error) {
    console.error(error);
    notify("Product could not be saved: " + error.message);
  }
}

function drawProducts() {
  const list = $("productList");

  if (!products.length) {
    list.innerHTML = "<p>No products added yet.</p>";
    return;
  }

  list.innerHTML = `
    <table>
      <tr>
        <th>Product</th>
        <th>MRP</th>
        <th>Retail</th>
        <th>Stock</th>
        <th>Actions</th>
      </tr>

      ${products.map((product) => `
        <tr>
          <td>${escapeHTML(product.name)}</td>
          <td>${money(getMRP(product))}</td>
          <td>${money(getRetail(product))}</td>
          <td>${Number(product.stock || 0)}</td>
          <td>
            <button type="button" data-edit="${product.id}">
              EDIT
            </button>
            <button type="button" class="danger-btn"
              data-delete="${product.id}">
              DELETE
            </button>
          </td>
        </tr>
      `).join("")}
    </table>
  `;

  list.querySelectorAll("[data-edit]").forEach((button) => {
    button.onclick = () => {
      const product = products.find(
        (item) => item.id === button.dataset.edit
      );
      if (product) renderProducts(product);
    };
  });

  list.querySelectorAll("[data-delete]").forEach((button) => {
    button.onclick = () => deleteProduct(button.dataset.delete);
  });
}

async function deleteProduct(id) {
  const product = products.find((item) => item.id === id);
  if (!product) return;

  if (!confirmAction(
    `WARNING!\n\nDelete "${product.name}" permanently?\n\nExisting saved bills will remain in bill history.`
  )) return;

  try {
    await deleteDoc(doc(db, "products", id));
    await loadAllData();
    renderProducts();
    notify("Product deleted.");
  } catch (error) {
    console.error(error);
    notify("Could not delete product: " + error.message);
  }
}

// BILLING
function renderBilling() {
  cart = [];

  $("pageContent").innerHTML = `
    <h2>Create Customer Bill</h2>

    <form id="billForm">
      <label>Customer Name</label>
      <input id="customerName" placeholder="Customer name">

      <label>Customer Mobile</label>
      <input id="customerMobile" type="tel" placeholder="Mobile number">

      <label>Select Product</label>
      <select id="billProduct" required>
        <option value="">Choose product</option>
        ${products.map((product) => `
          <option value="${product.id}">
            ${escapeHTML(product.name)}
            — Retail ${money(getRetail(product))}
            (Stock: ${Number(product.stock || 0)})
          </option>
        `).join("")}
      </select>

      <label>Price Type</label>
      <select id="billPriceType">
        <option value="retail">Retail Price</option>
        <option value="mrp">MRP</option>
      </select>

      <label>Quantity</label>
      <input id="billQuantity" type="number"
        min="1" step="1" value="1">

      <button type="button" id="addToCart">ADD TO BILL</button>

      <div id="cartList"></div>

      <label>GST Mode</label>
      <select id="gstMode">
        <option value="none">Without GST</option>
        <option value="5">GST 5%</option>
        <option value="12">GST 12%</option>
        <option value="18">GST 18%</option>
      </select>

      <label>Payment Method</label>
      <select id="paymentMethod">
        <option value="Cash">Cash</option>
        <option value="Online">Online Payment (QR)</option>
      </select>

      <label>Discount (₹)</label>
      <input id="billDiscount" type="number"
        min="0" step="0.01" value="0">

      <div id="billTotals"></div>
      <div id="paymentQR"></div>

      <button type="submit">SAVE BILL</button>
    </form>
  `;

  $("addToCart").onclick = addToCart;
  $("gstMode").onchange = calculateBill;
  $("billDiscount").oninput = calculateBill;
  $("paymentMethod").onchange = showPaymentQR;
  $("billForm").onsubmit = saveBill;

  drawCart();
  calculateBill();
}

function addToCart() {
  const id = $("billProduct").value;
  const quantity = Number($("billQuantity").value);
  const priceType = $("billPriceType").value;
  const product = products.find((item) => item.id === id);

  if (!product || !Number.isInteger(quantity) || quantity < 1) {
    notify("Select a valid product and quantity.");
    return;
  }

  const existing = cart.find((item) => item.id === id);
  const alreadyAdded = existing ? existing.quantity : 0;

  if (alreadyAdded + quantity > Number(product.stock || 0)) {
    notify("Not enough stock available.");
    return;
  }

  const mrp = getMRP(product);
  const retailPrice = getRetail(product);
  const price = priceType === "mrp" ? mrp : retailPrice;

  if (existing) {
    if (existing.priceType !== priceType) {
      notify("This product is already added with another price type.");
      return;
    }
    existing.quantity += quantity;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      mrp,
      retailPrice,
      priceType,
      price,
      quantity
    });
  }

  drawCart();
  calculateBill();
}

function drawCart() {
  const list = $("cartList");
  if (!list) return;

  list.innerHTML = cart.length ? `
    <h3>Bill Items</h3>
    <table>
      <tr>
        <th>Product</th>
        <th>Price Type</th>
        <th>Qty</th>
        <th>Total</th>
        <th></th>
      </tr>

      ${cart.map((item, index) => `
        <tr>
          <td>${escapeHTML(item.name)}</td>
          <td>${item.priceType === "mrp" ? "MRP" : "Retail"}</td>
          <td>${item.quantity}</td>
          <td>${money(item.price * item.quantity)}</td>
          <td>
            <button type="button" data-remove="${index}">X</button>
          </td>
        </tr>
      `).join("")}
    </table>
  ` : "<p>No products added.</p>";

  list.querySelectorAll("[data-remove]").forEach((button) => {
    button.onclick = () => {
      cart.splice(Number(button.dataset.remove), 1);
      drawCart();
      calculateBill();
    };
  });
}

function getBillTotals() {
  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  const discountInput = Number($("billDiscount")?.value || 0);
  const discount = Math.min(
    Math.max(0, discountInput),
    subtotal
  );

  const taxable = subtotal - discount;
  const gstRate = Number($("gstMode")?.value || 0);
  const gst = taxable * gstRate / 100;

  return {
    subtotal,
    discount,
    taxable,
    gstRate,
    gst,
    total: taxable + gst
  };
}

function calculateBill() {
  const totals = getBillTotals();
  const output = $("billTotals");

  if (!output) return;

  output.innerHTML = `
    <hr>
    <p>Subtotal: ${money(totals.subtotal)}</p>
    <p>Discount: ${money(totals.discount)}</p>
    <p>Taxable Amount: ${money(totals.taxable)}</p>
    <p>GST (${totals.gstRate}%): ${money(totals.gst)}</p>
    <h2>Grand Total: ${money(totals.total)}</h2>
    <hr>
  `;

  showPaymentQR();
}

function showPaymentQR() {
  const area = $("paymentQR");
  if (!area) return;

  if ($("paymentMethod").value !== "Online") {
    area.innerHTML = "";
    return;
  }

  area.innerHTML = settings.qrUrl
    ? `
      <h3>Scan to Pay</h3>
      <img src="${escapeHTML(settings.qrUrl)}"
        alt="Owner payment QR"
        style="width:220px;max-width:100%;background:white;padding:10px;border-radius:10px">
      <p>Complete payment and ask the owner to verify it.</p>
    `
    : "<p>Owner has not uploaded a payment QR yet.</p>";
}

// SAVE BILL AND REDUCE STOCK ATOMICALLY
async function saveBill(event) {
  event.preventDefault();

  if (!cart.length) {
    notify("Add at least one product.");
    return;
  }

  const totals = getBillTotals();
  const paymentMethod = $("paymentMethod").value;

  if (!Number.isFinite(totals.total) || totals.total < 0) {
    notify("Invalid bill total.");
    return;
  }

  const paymentStatus =
    paymentMethod === "Cash" ? "Paid" : "Pending";

  const billNumber = "PH-" + Date.now().toString().slice(-9);
  const billRef = doc(collection(db, "bills"));

  const billData = {
    billNumber,
    customerName: $("customerName").value.trim(),
    customerMobile: $("customerMobile").value.trim(),
    items: cart.map((item) => ({ ...item })),
    ...totals,
    paymentMethod,
    paymentStatus,
    date: new Date().toLocaleDateString("en-IN"),
    createdAt: serverTimestamp()
  };

  try {
    await runTransaction(db, async (transaction) => {
      const productRefs = cart.map((item) =>
        doc(db, "products", item.id)
      );

      const snapshots = [];

      for (const productRef of productRefs) {
        snapshots.push(await transaction.get(productRef));
      }

      for (let i = 0; i < cart.length; i++) {
        const item = cart[i];
        const snapshot = snapshots[i];

        if (!snapshot.exists()) {
          throw new Error(`Product not found: ${item.name}`);
        }

        const currentStock = Number(snapshot.data().stock || 0);

        if (currentStock < item.quantity) {
          throw new Error(`Insufficient stock for ${item.name}`);
        }
      }

      for (let i = 0; i < cart.length; i++) {
        const item = cart[i];
        const snapshot = snapshots[i];

        transaction.update(productRefs[i], {
          stock: Number(snapshot.data().stock || 0) - item.quantity
        });
      }

      transaction.set(billRef, billData);
    });

    await loadAllData();

    notify("Bill saved: " + billNumber);

    renderSavedBill({
      ...billData,
      id: billRef.id
    });

  } catch (error) {
    console.error(error);
    notify("Bill could not be saved: " + error.message);
  }
}

// SAVED BILL RECEIPT
function renderSavedBill(bill) {
  $("pageContent").innerHTML = `
    <div id="printArea">
      <h2>${escapeHTML(settings.businessName || "PURGABHA HOUSE RJ 18")}</h2>
      <p>Bill Number: ${escapeHTML(bill.billNumber)}</p>
      <p>Date: ${escapeHTML(bill.date)}</p>
      <p>Customer: ${escapeHTML(bill.customerName || "Walk-in")}</p>
      <p>Mobile: ${escapeHTML(bill.customerMobile || "-")}</p>

      <table>
        <tr>
          <th>Product</th>
          <th>Price</th>
          <th>Qty</th>
          <th>Amount</th>
        </tr>
        ${bill.items.map((item) => `
          <tr>
            <td>${escapeHTML(item.name)}</td>
            <td>${money(item.price)}</td>
            <td>${item.quantity}</td>
            <td>${money(item.price * item.quantity)}</td>
          </tr>
        `).join("")}
      </table>

      <p>Subtotal: ${money(bill.subtotal)}</p>
      <p>Discount: ${money(bill.discount)}</p>
      <p>GST: ${money(bill.gst)}</p>
      <h2>Grand Total: ${money(bill.total)}</h2>
      <p>Payment: ${escapeHTML(bill.paymentMethod)}</p>
      <p>Status: ${escapeHTML(bill.paymentStatus)}</p>
      <p>Thank you for shopping with us!</p>
    </div>

    <button id="printBill">PRINT BILL</button>
    <button id="newBill">NEW BILL</button>
    <button id="backHistory">BILL HISTORY</button>
  `;

  $("printBill").onclick = printReceipt;
  $("newBill").onclick = () => showPage("billing");
  $("backHistory").onclick = () => showPage("history");
}

// HISTORY
function renderHistory() {
  $("pageContent").innerHTML = `
    <h2>Bill History</h2>
    <input id="billSearch"
      placeholder="Search bill number or customer">
    <div id="historyList"></div>
  `;

  drawHistory();
  $("billSearch").oninput = drawHistory;
}

function drawHistory() {
  const search = ($("billSearch")?.value || "").toLowerCase();

  const filtered = bills.filter((bill) =>
    String(bill.billNumber || "").toLowerCase().includes(search) ||
    String(bill.customerName || "").toLowerCase().includes(search) ||
    String(bill.customerMobile || "").toLowerCase().includes(search)
  );

  $("historyList").innerHTML = filtered.length ? `
    <table>
      <tr>
        <th>Bill</th>
        <th>Customer</th>
        <th>Total</th>
        <th>Payment</th>
        <th>Status</th>
        <th>Actions</th>
      </tr>

      ${filtered.map((bill) => `
        <tr>
          <td>${escapeHTML(bill.billNumber)}</td>
          <td>${escapeHTML(bill.customerName || "Walk-in")}</td>
          <td>${money(bill.total)}</td>
          <td>${escapeHTML(bill.paymentMethod)}</td>
          <td>${escapeHTML(bill.paymentStatus)}</td>
          <td>
            <button data-view="${bill.id}">VIEW</button>
            ${bill.paymentStatus === "Pending"
              ? `<button data-paid="${bill.id}">MARK PAID</button>`
              : ""}
            <button class="danger-btn"
              data-delete-bill="${bill.id}">
              DELETE
            </button>
          </td>
        </tr>
      `).join("")}
    </table>
  ` : "<p>No bills found.</p>";

  $("historyList").querySelectorAll("[data-view]").forEach((button) => {
    button.onclick = () => {
      const bill = bills.find((item) => item.id === button.dataset.view);
      if (bill) renderSavedBill(bill);
    };
  });

  $("historyList").querySelectorAll("[data-paid]").forEach((button) => {
    button.onclick = async () => {
      if (!confirmAction("Have you verified the payment?")) return;

      try {
        await updateDoc(doc(db, "bills", button.dataset.paid), {
          paymentStatus: "Paid"
        });

        await loadAllData();
        drawHistory();
        notify("Payment marked as paid.");
      } catch (error) {
        notify("Update failed: " + error.message);
      }
    };
  });

  $("historyList").querySelectorAll("[data-delete-bill]").forEach((button) => {
    button.onclick = () => deleteBill(button.dataset.deleteBill);
  });
}

// DELETE BILL AND RESTORE STOCK ATOMICALLY
async function deleteBill(billId) {
  const bill = bills.find((item) => item.id === billId);
  if (!bill) return;

  const warning =
    `WARNING!\n\nDelete bill ${bill.billNumber} permanently?\n\n` +
    `Total: ${money(bill.total)}\n\n` +
    `Its items will be returned to stock where the products still exist. ` +
    `The bill will disappear from reports.`;

  if (!confirmAction(warning)) return;

  try {
    await runTransaction(db, async (transaction) => {
      const billRef = doc(db, "bills", billId);
      const freshBill = await transaction.get(billRef);

      if (!freshBill.exists()) {
        throw new Error("This bill has already been deleted.");
      }

      const items = freshBill.data().items || [];
      const productRefs = items.map((item) =>
        doc(db, "products", item.id)
      );

      const productSnapshots = [];

      for (const productRef of productRefs) {
        productSnapshots.push(await transaction.get(productRef));
      }

      for (let i = 0; i < items.length; i++) {
        if (!productSnapshots[i].exists()) continue;

        const currentStock = Number(
          productSnapshots[i].data().stock || 0
        );

        transaction.update(productRefs[i], {
          stock: currentStock + Number(items[i].quantity || 0)
        });
      }

      transaction.delete(billRef);
    });

    await loadAllData();
    renderHistory();
    notify("Bill deleted and stock updated.");
  } catch (error) {
    console.error(error);
    notify("Bill deletion failed: " + error.message);
  }
}

// REPORTS
function renderReports() {
  const total = bills.reduce(
    (sum, bill) => sum + Number(bill.total || 0), 0
  );

  const paid = bills
    .filter((bill) => bill.paymentStatus === "Paid")
    .reduce((sum, bill) => sum + Number(bill.total || 0), 0);

  const pending = bills
    .filter((bill) => bill.paymentStatus === "Pending")
    .reduce((sum, bill) => sum + Number(bill.total || 0), 0);

  $("pageContent").innerHTML = `
    <h2>Sales Reports</h2>

    <div class="stat-card">
      <span>All-time Sales</span>
      <h2>${money(total)}</h2>
    </div>

    <br>

    <div class="stat-card">
      <span>Paid Amount</span>
      <h2>${money(paid)}</h2>
    </div>

    <br>

    <div class="stat-card">
      <span>Pending Amount</span>
      <h2>${money(pending)}</h2>
    </div>

    <br>
    <p>Total bills: ${bills.length}</p>
  `;
}

// PAYMENT QR SETTINGS
function renderPayment() {
  $("pageContent").innerHTML = `
    <h2>Online Payment QR</h2>
    <p>Upload your store's payment QR image.</p>

    <label>Select QR Image</label>
    <input type="file" id="qrFile"
      accept="image/png,image/jpeg,image/webp">

    <button id="uploadQR">UPLOAD QR</button>

    <div id="qrPreview"></div>

    <button id="deleteQR" class="danger-btn">DELETE QR</button>
  `;

  if (settings.qrUrl) {
    $("qrPreview").innerHTML = `
      <br>
      <img src="${escapeHTML(settings.qrUrl)}"
        alt="Payment QR"
        style="width:220px;max-width:100%;background:white;padding:10px">
    `;
  }

  $("uploadQR").onclick = uploadQR;
  $("deleteQR").onclick = deleteQR;
}

async function uploadQR() {
  const file = $("qrFile").files[0];

  if (!file) {
    notify("Select a QR image first.");
    return;
  }

  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    notify("Only PNG, JPG or WEBP images are allowed.");
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    notify("QR image must be under 2 MB.");
    return;
  }

  try {
    const imageRef = ref(
      storage,
      "payment-qr/" + currentUser.uid + "/store-qr"
    );

    await uploadBytes(imageRef, file);
    const url = await getDownloadURL(imageRef);

    await setDoc(doc(db, "settings", "store"), {
      qrUrl: url
    }, { merge: true });

    settings.qrUrl = url;
    renderPayment();
    notify("Payment QR uploaded successfully.");
  } catch (error) {
    console.error(error);
    notify("QR upload failed: " + error.message);
  }
}

async function deleteQR() {
  if (!settings.qrUrl) {
    notify("No QR image uploaded.");
    return;
  }

  if (!confirmAction("WARNING! Delete the payment QR?")) return;

  try {
    const imageRef = ref(
      storage,
      "payment-qr/" + currentUser.uid + "/store-qr"
    );

    await deleteObject(imageRef);

    await setDoc(doc(db, "settings", "store"), {
      qrUrl: ""
    }, { merge: true });

    settings.qrUrl = "";
    renderPayment();
    notify("QR deleted.");
  } catch (error) {
    notify("Could not delete QR: " + error.message);
  }
}

// PRINTER
function renderPrinter() {
  $("pageContent").innerHTML = `
    <h2>Printer Settings</h2>

    <label>Choose paper layout</label>
    <select id="printerSize">
      <option value="A4">A4 Printer</option>
      <option value="80mm">80mm Thermal Printer</option>
      <option value="58mm">58mm Thermal Printer</option>
    </select>

    <br><br>
    <button id="savePrinter">SAVE SETTINGS</button>
    <button id="testPrint">TEST PRINT</button>

    <p>Bluetooth printing depends on your printer and device/browser support.</p>
  `;

  $("printerSize").value = settings.printerSize || "80mm";

  $("savePrinter").onclick = async () => {
    settings.printerSize = $("printerSize").value;

    try {
      await setDoc(doc(db, "settings", "store"), {
        printerSize: settings.printerSize
      }, { merge: true });

      notify("Printer setting saved.");
    } catch (error) {
      notify("Could not save setting: " + error.message);
    }
  };

  $("testPrint").onclick = () => window.print();
}

function printReceipt() {
  const size = settings.printerSize || "80mm";
  const area = $("printArea");

  if (!area) return;

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    notify("Allow pop-ups to print the bill.");
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>PH RJ18 Bill</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 15px;
          color: black;
          max-width: ${size === "A4" ? "210mm" : size};
          margin: auto;
        }
        table { width: 100%; border-collapse: collapse; }
        td, th {
          border-bottom: 1px solid #aaa;
          padding: 7px 3px;
          text-align: left;
        }
        @page {
          size: ${size === "A4" ? "A4" : size + " auto"};
          margin: 5mm;
        }
      </style>
    </head>
    <body>${area.innerHTML}</body>
    </html>
  `);

  printWindow.document.close();

  printWindow.onload = () => {
    printWindow.focus();
    printWindow.print();
  };
}

// BUSINESS SETTINGS
function renderSettings() {
  $("pageContent").innerHTML = `
    <h2>Business Details</h2>

    <form id="businessForm">
      <label>Business Name</label>
      <input id="businessName"
        value="${escapeHTML(settings.businessName || "PURGABHA HOUSE RJ 18")}">

      <label>Business Address</label>
      <textarea id="businessAddress">${escapeHTML(settings.businessAddress || "")}</textarea>

      <label>Contact Number</label>
      <input id="businessPhone"
        value="${escapeHTML(settings.businessPhone || "")}">

      <label>GSTIN (Optional)</label>
      <input id="businessGSTIN"
        value="${escapeHTML(settings.businessGSTIN || "")}">

      <button type="submit">SAVE BUSINESS DETAILS</button>
    </form>
  `;

  $("businessForm").onsubmit = async (event) => {
    event.preventDefault();

    const data = {
      businessName: $("businessName").value.trim(),
      businessAddress: $("businessAddress").value.trim(),
      businessPhone: $("businessPhone").value.trim(),
      businessGSTIN: $("businessGSTIN").value.trim()
    };

    try {
      await setDoc(doc(db, "settings", "store"), data, {
        merge: true
      });

      settings = { ...settings, ...data };
      notify("Business details saved.");
    } catch (error) {
      notify("Could not save details: " + error.message);
    }
  };
}

console.log("PURGABHA HOUSE RJ 18 POS loaded.");

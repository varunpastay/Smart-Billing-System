let qrInstance = null;
const BILL_COUNTER_KEY_PREFIX = "svt-bill-counter-";
const BILLS_STORAGE_KEY = "svt-bills";

function getNextBillNumber(year) {
  const key = BILL_COUNTER_KEY_PREFIX + year;
  const current = parseInt(localStorage.getItem(key) || "0", 10);
  const next = current + 1;
  localStorage.setItem(key, String(next));
  return `${String(next).padStart(4, "0")}/${year}`;
}

function loadBillsMap() {
  try {
    const raw = localStorage.getItem(BILLS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    console.error("Failed to parse saved bills", e);
    return {};
  }
}

function saveBillsMap(map) {
  localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(map));
}

function addItemRow(name = "", qty = 1, mrp = 0, rate = 0) {
  const tbody = document.getElementById("items-input-body");
  const tr = document.createElement("tr");

  tr.innerHTML = `
    <td><input type="text" class="item-name" value="${name}"/></td>
    <td><input type="number" class="item-qty" min="0" step="1" value="${qty}"/></td>
    <td><input type="number" class="item-mrp" min="0" step="0.01" value="${mrp}"/></td>
    <td><input type="number" class="item-rate" min="0" step="0.01" value="${rate}"/></td>
    <td><button type="button" class="remove-row">X</button></td>
  `;

  tbody.appendChild(tr);

  tr.querySelector(".remove-row").addEventListener("click", () => {
    tr.remove();
    refreshBill();
  });

  ["item-qty", "item-rate", "item-mrp"].forEach((cls) => {
    tr
      .querySelector("." + cls)
      .addEventListener("input", () => refreshBill());
  });
}

function getItemsFromForm() {
  const rows = Array.from(
    document.querySelectorAll("#items-input-body tr")
  );

  return rows.map((row) => {
    const name = row.querySelector(".item-name").value || "";
    const qty = parseFloat(row.querySelector(".item-qty").value) || 0;
    const mrp = parseFloat(row.querySelector(".item-mrp").value) || 0;
    const rate = parseFloat(row.querySelector(".item-rate").value) || 0;
    const amt = qty * rate;
    return { name, qty, mrp, rate, amt };
  });
}

function refreshBill() {
  updateTotalsFromForm();
  updatePreview();
}

function updateTotalsFromForm() {
  const items = getItemsFromForm();
  const totalSale = items.reduce((sum, item) => sum + item.amt, 0);
  const totalMrp = items.reduce(
    (sum, item) => sum + item.mrp * item.qty,
    0
  );

  const totalSaleInput = document.getElementById("totalSale");
  totalSaleInput.value = totalSale.toFixed(2);

  const totalSavings = Math.max(totalMrp - totalSale, 0);
  const totalSavingsInput = document.getElementById("totalSavings");
  totalSavingsInput.value = totalSavings.toFixed(2);

  const netPayableInput = document.getElementById("netPayable");
  const netPayable = totalSale; // customer pays the RATE total
  netPayableInput.value = netPayable.toFixed(2);
}

function numberToWordsIndian(num) {
  if (num === 0) return "Zero";

  const a = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const b = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  function inWords(n) {
    let str = "";
    if (n > 19) {
      str += b[Math.floor(n / 10)] + (n % 10 ? " " + a[n % 10] : "");
    } else {
      str += a[n];
    }
    return str.trim();
  }

  function sectionToWords(n, label) {
    if (!n) return "";
    return (inWords(n) + " " + label + " ").trim() + " ";
  }

  let result = "";
  let n = Math.floor(num);

  result += sectionToWords(Math.floor(n / 10000000), "Crore");
  n = n % 10000000;
  result += sectionToWords(Math.floor(n / 100000), "Lakh");
  n = n % 100000;
  result += sectionToWords(Math.floor(n / 1000), "Thousand");
  n = n % 1000;
  result += sectionToWords(Math.floor(n / 100), "Hundred");
  n = n % 100;

  if (n > 0) {
    result += (result ? "and " : "") + inWords(n);
  }

  return result.trim();
}

function getBillDataFromForm() {
  const billNo = document.getElementById("billNo").value;
  const billDate = document.getElementById("billDate").value;
  const customerName = document.getElementById("customerName").value;
  const custMobile = document.getElementById("custMobile").value;
  const items = getItemsFromForm();
  const totalSale = parseFloat(
    document.getElementById("totalSale").value || "0"
  );
  const totalSavings = parseFloat(
    document.getElementById("totalSavings").value || "0"
  );
  const netPayable = parseFloat(
    document.getElementById("netPayable").value || "0"
  );

  return {
    billNo,
    billDate,
    customerName,
    custMobile,
    items,
    totalSale,
    totalSavings,
    netPayable,
  };
}

function setFormFromBillData(data) {
  if (!data) return;

  document.getElementById("billNo").value = data.billNo || "";
  document.getElementById("billDate").value = data.billDate || "";
  document.getElementById("customerName").value = data.customerName || "";
  document.getElementById("custMobile").value = data.custMobile || "";
  document.getElementById("totalSale").value =
    (data.totalSale || 0).toFixed(2);
  document.getElementById("totalSavings").value =
    data.totalSavings != null ? data.totalSavings : 0;
  document.getElementById("netPayable").value =
    (data.netPayable || 0).toFixed(2);

  const tbody = document.getElementById("items-input-body");
  tbody.innerHTML = "";
  if (Array.isArray(data.items) && data.items.length) {
    data.items.forEach((item) => {
      addItemRow(item.name, item.qty, item.mrp, item.rate);
    });
  } else {
    addItemRow();
  }

  updateTotalsFromForm();
  updatePreview();
}

function saveCurrentBill() {
  const data = getBillDataFromForm();
  if (!data.billNo) return;

  const bills = loadBillsMap();
  bills[data.billNo] = data;
  saveBillsMap(bills);
  populateSavedBillsDropdown(bills, data.billNo);
}

function populateSavedBillsDropdown(billsMap, selectedBillNo) {
  const select = document.getElementById("savedBills");
  if (!select) return;

  const entries = Object.keys(billsMap).sort();
  select.innerHTML = '<option value="">-- Select --</option>';
  entries.forEach((billNo) => {
    const option = document.createElement("option");
    option.value = billNo;
    option.textContent = billNo;
    if (billNo === selectedBillNo) {
      option.selected = true;
    }
    select.appendChild(option);
  });
}

function getBillsArray() {
  const map = loadBillsMap();
  return Object.values(map);
}

function renderDailyReport(dateStr) {
  const summaryEl = document.getElementById("report-summary");
  const billsEl = document.getElementById("report-bills");
  if (!summaryEl || !billsEl) return;

  if (!dateStr) {
    summaryEl.textContent = "Select a date to see report.";
    billsEl.innerHTML = "";
    return;
  }

  const bills = getBillsArray().filter((b) => b.billDate === dateStr);

  if (!bills.length) {
    summaryEl.textContent = "No bills found for this date.";
    billsEl.innerHTML = "";
    return;
  }

  const totalSale = bills.reduce((s, b) => s + (b.totalSale || 0), 0);
  const totalSavings = bills.reduce((s, b) => s + (b.totalSavings || 0), 0);
  const netPayable = bills.reduce((s, b) => s + (b.netPayable || 0), 0);

  summaryEl.textContent = `Bills: ${bills.length} | Total Sale: ${totalSale.toFixed(
    2
  )} | Total Savings: ${totalSavings.toFixed(
    2
  )} | Net Payable: ${netPayable.toFixed(2)}`;

  const rows = bills
    .sort((a, b) => (a.billNo || "").localeCompare(b.billNo || ""))
    .map(
      (b) =>
        `<tr>
          <td>${b.billNo || ""}</td>
          <td>${b.customerName || ""}</td>
          <td>${(b.totalSale || 0).toFixed(2)}</td>
          <td>${(b.totalSavings || 0).toFixed(2)}</td>
          <td>${(b.netPayable || 0).toFixed(2)}</td>
        </tr>`
    )
    .join("");

  billsEl.innerHTML = `
    <table class="items-input">
      <thead>
        <tr>
          <th>Bill No</th>
          <th>Customer</th>
          <th>Total Sale</th>
          <th>Total Savings</th>
          <th>Net Payable</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function updatePreview() {
  const billNo = document.getElementById("billNo").value;
  const billDate = document.getElementById("billDate").value;
  const customerName =
    document.getElementById("customerName").value || "Cash";
  const custMobile = document.getElementById("custMobile").value;

  document.getElementById("meta-billNo").textContent = billNo;
  document.getElementById("meta-billDate").textContent = billDate;
  document.getElementById("meta-customerName").textContent = customerName;
  document.getElementById("meta-custMobile").textContent = custMobile;

  const items = getItemsFromForm();
  const tbody = document.getElementById("bill-items-body");
  tbody.innerHTML = "";

  let totalQty = 0;
  let totalSale = 0;

  items.forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.name}</td>
      <td class="col-qty">${item.qty}</td>
      <td class="col-mrp">${item.mrp.toFixed(2)}</td>
      <td class="col-rate">${item.rate.toFixed(2)}</td>
      <td class="col-amt">${item.amt.toFixed(2)}</td>
    `;
    tbody.appendChild(tr);

    totalQty += item.qty;
    totalSale += item.amt;
  });

  document.getElementById("bill-total-qty").textContent = totalQty.toFixed(2);
  document.getElementById("bill-total-sale").textContent =
    totalSale.toFixed(2);

  const netPayable = parseFloat(
    document.getElementById("netPayable").value || "0"
  );
  document.getElementById("amount-in-words").textContent =
    numberToWordsIndian(Math.round(netPayable));

  const totalSaleInput = parseFloat(
    document.getElementById("totalSale").value || "0"
  );
  const totalSavingsInput = parseFloat(
    document.getElementById("totalSavings").value || "0"
  );

  document.getElementById(
    "summary-total-sale"
  ).textContent = totalSaleInput.toFixed(2);
  document.getElementById(
    "summary-total-savings"
  ).textContent = totalSavingsInput.toFixed(2);
  document.getElementById("summary-net-payable").textContent =
    netPayable.toFixed(2);

  const now = new Date();
  const timeString = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
  document.getElementById("summary-time").textContent = timeString;

  // Update QR code for total amount as UPI payment link
  if (qrInstance) {
    qrInstance.clear();
    const amount = netPayable.toFixed(2);
    const upiId = "9538723988-2@ybl";
    const tn = encodeURIComponent(
      `Shri Vijaylaxmi Textiles Bill ${billNo || ""}`.trim()
    );
    const upiUrl = `upi://pay?pa=${encodeURIComponent(
      upiId
    )}&cu=INR&am=${encodeURIComponent(amount)}&tn=${tn}`;
    qrInstance.makeCode(upiUrl);
  }
}

function init() {
  document
    .getElementById("add-row-btn")
    .addEventListener("click", () => addItemRow());
  document.getElementById("print-btn").addEventListener("click", () => {
    updateTotalsFromForm();
    saveCurrentBill();
    updatePreview();
    window.print();
  });

  const loadBillBtn = document.getElementById("load-bill-btn");
  if (loadBillBtn) {
    loadBillBtn.addEventListener("click", () => {
      const select = document.getElementById("savedBills");
      const billNo = select ? select.value : "";
      if (!billNo) return;
      const bills = loadBillsMap();
      const data = bills[billNo];
      if (data) {
        setFormFromBillData(data);
      }
    });
  }

  const reportDate = document.getElementById("reportDate");
  const showReportBtn = document.getElementById("show-report-btn");
  if (reportDate) {
    reportDate.valueAsDate = new Date();
  }
  if (showReportBtn) {
    showReportBtn.addEventListener("click", () => {
      if (reportDate) {
        renderDailyReport(reportDate.value);
      }
    });
  }

  ["billNo", "customerName", "custMobile"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => refreshBill());
    }
  });

  const billDate = document.getElementById("billDate");
  if (billDate) {
    billDate.addEventListener("change", () => refreshBill());
  }

  if (billDate) {
    billDate.valueAsDate = new Date();
  }

  // Auto-generate bill number like 0001/2026 based on current year
  const billNoInput = document.getElementById("billNo");
  const currentYear = billDate.valueAsDate
    ? billDate.valueAsDate.getFullYear()
    : new Date().getFullYear();
  billNoInput.value = getNextBillNumber(currentYear);

  populateSavedBillsDropdown(loadBillsMap());

  const qrElement = document.getElementById("qrcode");
  if (qrElement && window.QRCode) {
    qrInstance = new QRCode(qrElement, {
      width: 80,
      height: 80,
    });
  }

  addItemRow();
  updateTotalsFromForm();
  updatePreview();
}

document.addEventListener("DOMContentLoaded", init);


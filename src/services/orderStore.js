const fs = require("fs");
const XLSX = require("xlsx");
const { ordersFilePath } = require("../config/env");
const { logInfo } = require("../utils/logger");

const HEADERS = ["Name", "Items", "Address", "Phone", "Timestamp"];
let writeQueue = Promise.resolve();

function ensureWorkbook() {
  if (fs.existsSync(ordersFilePath)) {
    return XLSX.readFile(ordersFilePath);
  }

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([HEADERS]);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Orders");
  XLSX.writeFile(workbook, ordersFilePath);
  return workbook;
}

function appendOrderRow(workbook, order) {
  const worksheet = workbook.Sheets.Orders;
  const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  rows.push([
    order.name,
    order.items,
    order.address,
    order.phone,
    new Date().toLocaleString(),
  ]);
  workbook.Sheets.Orders = XLSX.utils.aoa_to_sheet(rows);
}

function saveOrder(order) {
  writeQueue = writeQueue.then(async () => {
    const workbook = ensureWorkbook();
    appendOrderRow(workbook, order);
    XLSX.writeFile(workbook, ordersFilePath);
    logInfo("Order saved to Excel", {
      name: order.name,
      phone: order.phone,
      timestamp: new Date().toISOString(),
    });
  });

  return writeQueue;
}

module.exports = {
  saveOrder,
};

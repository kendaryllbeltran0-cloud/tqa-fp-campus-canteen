
const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 3000;

const ordersFile = path.join(__dirname, "data", "orders.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const menu = [
    { id: 1, name: "Chicken Rice Meal", price: 85, available: true },
    { id: 2, name: "Ham Sandwich", price: 45, available: true },
    { id: 3, name: "French Fries", price: 50, available: true },
    { id: 4, name: "Chicken Burger", price: 65, available: true },
    { id: 5, name: "Iced Tea", price: 25, available: true },
    { id: 6, name: "Bottled Water", price: 20, available: true }
];

function readOrders() {
    const data = fs.readFileSync(ordersFile, "utf8").replace(/^\uFEFF/, "");
    return JSON.parse(data);
}

function saveOrders(orders) {
    fs.writeFileSync(ordersFile, JSON.stringify(orders, null, 2));
}

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/api/menu", (req, res) => {
    res.status(200).json(menu);
});

app.get("/api/orders", (req, res) => {
    const status = req.query.status;
    let orders = readOrders();

    if (status) {
        orders = orders.filter(order =>
            order.status.toLowerCase() === status.toLowerCase()
        );
    }

    res.status(200).json(orders);
});

app.post("/api/orders", (req, res) => {
    const { customerName, product, quantity } = req.body;

    if (
        typeof customerName !== "string" ||
        !customerName.trim() ||
        typeof product !== "string" ||
        !product.trim() ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 50
    ) {
        return res.status(400).json({
            message: "Invalid order information."
        });
    }

    const selectedProduct = menu.find(item =>
        item.name === product && item.available
    );

    if (!selectedProduct) {
        return res.status(400).json({
            message: "Product is unavailable or does not exist."
        });
    }

    const orders = readOrders();

    const newOrder = {
        id: orders.length
            ? Math.max(...orders.map(order => order.id)) + 1
            : 1,
        customerName: customerName.trim(),
        product: selectedProduct.name,
        price: selectedProduct.price,
        quantity,
        total: selectedProduct.price * quantity,
        status: "Pending"
    };

    orders.push(newOrder);
    saveOrders(orders);

    res.status(201).json({
        message: "Order submitted successfully.",
        order: newOrder
    });
});

app.get("/api/admin/orders", (req, res) => {
    res.status(401).json({
        message: "Authentication required."
    });
});

app.listen(PORT, () => {
    console.log(`Canteen app running at http://localhost:${PORT}`);
});

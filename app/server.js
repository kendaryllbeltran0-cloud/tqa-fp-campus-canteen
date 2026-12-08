
const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const session = require("express-session");

const app = express();
const PORT = process.env.PORT || 3000;

const ordersFile = path.join(__dirname, "data", "orders.json");
const usersFile = path.join(__dirname, "data", "users.json");
const menuFile = path.join(__dirname, "data", "menu.json");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Session configuration
const sessionSecret = process.env.SESSION_SECRET;

if (process.env.NODE_ENV === "production" && !sessionSecret) {
    throw new Error("SESSION_SECRET must be configured in production.");
}

app.use(session({
    name: "canteen.sid",
    secret: sessionSecret || "local-development-secret-change-this",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 2
    }
}));

app.use(express.static(path.join(__dirname, "public")));

// Default menu data is stored in menu.json so staff changes persist after restart.
const defaultMenu = [
    { id: 1, name: "Chicken Rice Meal", price: 85, available: true },
    { id: 2, name: "Ham Sandwich", price: 45, available: true },
    { id: 3, name: "French Fries", price: 50, available: true },
    { id: 4, name: "Chicken Burger", price: 65, available: true },
    { id: 5, name: "Iced Tea", price: 25, available: true },
    { id: 6, name: "Bottled Water", price: 20, available: true }
];

// Ensure data files exist
function ensureDataFiles() {
    const dataDirectory = path.join(__dirname, "data");

    if (!fs.existsSync(dataDirectory)) {
        fs.mkdirSync(dataDirectory, { recursive: true });
    }

    if (!fs.existsSync(ordersFile)) {
        fs.writeFileSync(ordersFile, "[]");
    }

    if (!fs.existsSync(usersFile)) {
        fs.writeFileSync(usersFile, "[]");
    }

    if (!fs.existsSync(menuFile)) {
        fs.writeFileSync(menuFile, JSON.stringify(defaultMenu, null, 2));
    }
}

ensureDataFiles();

// Read and save JSON data
function readJSON(file) {
    try {
        const data = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
        const parsed = JSON.parse(data);

        if (!Array.isArray(parsed)) {
            throw new Error("Expected a JSON array.");
        }

        return parsed;
    } catch (error) {
        console.error(`Error reading ${path.basename(file)}:`, error.message);
        throw error;
    }
}

function saveJSON(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function readOrders() {
    return readJSON(ordersFile);
}

function saveOrders(orders) {
    saveJSON(ordersFile, orders);
}

function readUsers() {
    return readJSON(usersFile);
}

function saveUsers(users) {
    saveJSON(usersFile, users);
}

function readMenu() {
    return readJSON(menuFile);
}

function saveMenu(items) {
    saveJSON(menuFile, items);
}

function validateMenuItem(name, price, available) {
    return typeof name === "string" &&
        name.trim().length >= 2 &&
        name.trim().length <= 60 &&
        typeof price === "number" &&
        Number.isFinite(price) &&
        price > 0 &&
        price <= 100000 &&
        typeof available === "boolean";
}

// Remove private fields before returning user information
function publicUser(user) {
    return {
        id: user.id,
        username: user.username,
        role: user.role
    };
}

// Authentication middleware
function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            message: "Authentication required. Please log in."
        });
    }

    next();
}

// Staff and administrator authorization

function requireStaff(req, res, next) {
    // First check whether the user is logged in.
    if (!req.session.user) {
        return res.status(401).json({
            message: "Authentication required. Please log in."
        });
    }

    // Then check whether the logged-in user has permission.
    if (!["staff", "admin"].includes(req.session.user.role)) {
        return res.status(403).json({
            message: "Staff or administrator access required."
        });
    }

    next();
}


// Administrator authorization
function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== "admin") {
        return res.status(403).json({
            message: "Administrator access required."
        });
    }

    next();
}

// Create the initial administrator from environment variables.
// Never create a public administrator registration endpoint.
async function createInitialAdmin() {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;

    if (!username || !password) {
        console.log(
            "No initial administrator configured. " +
            "Set ADMIN_USERNAME and ADMIN_PASSWORD to create one."
        );
        return;
    }

    if (username.trim().length < 3 || password.length < 12) {
        throw new Error(
            "Administrator username must be at least 3 characters " +
            "and password must be at least 12 characters."
        );
    }

    const users = readUsers();

    const existingAdmin = users.find(user => user.role === "admin");

    if (existingAdmin) {
        console.log("Initial administrator already exists.");
        return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    users.push({
        id: users.length
            ? Math.max(...users.map(user => user.id)) + 1
            : 1,
        username: username.trim(),
        passwordHash,
        role: "admin",
        createdAt: new Date().toISOString()
    });

    saveUsers(users);

    console.log("Initial administrator account created.");
}

// Home page
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Customer registration
app.post("/api/register", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            !/^[a-zA-Z0-9_]{3,30}$/.test(username.trim()) ||
            password.length < 8 ||
            password.length > 72
        ) {
            return res.status(400).json({
                message:
                    "Username must be 3-30 characters using letters, " +
                    "numbers, or underscores. Password must be 8-72 characters."
            });
        }

        const users = readUsers();
        const normalizedUsername = username.trim().toLowerCase();

        const existingUser = users.find(
            user => user.username.toLowerCase() === normalizedUsername
        );

        if (existingUser) {
            return res.status(409).json({
                message: "Username is already registered."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const newUser = {
            id: users.length
                ? Math.max(...users.map(user => user.id)) + 1
                : 1,
            username: username.trim(),
            passwordHash,
            role: "customer",
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        saveUsers(users);

        res.status(201).json({
            message: "Customer account created successfully.",
            user: publicUser(newUser)
        });
    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            message: "Unable to register account."
        });
    }
});

// User login
app.post("/api/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            !username.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Username and password are required."
            });
        }

        const users = readUsers();

        const user = users.find(
            account =>
                account.username.toLowerCase() ===
                username.trim().toLowerCase()
        );

        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({
                message: "Invalid username or password."
            });
        }

        // Regenerate the session to prevent session fixation.
        req.session.regenerate(error => {
            if (error) {
                console.error("Session error:", error);

                return res.status(500).json({
                    message: "Unable to create login session."
                });
            }

            req.session.user = publicUser(user);

            req.session.save(saveError => {
                if (saveError) {
                    console.error("Session save error:", saveError);

                    return res.status(500).json({
                        message: "Unable to save login session."
                    });
                }

                res.status(200).json({
                    message: "Login successful.",
                    user: publicUser(user)
                });
            });
        });
    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            message: "Unable to log in."
        });
    }
});

// Check current logged-in user
app.get("/api/me", requireLogin, (req, res) => {
    res.status(200).json({
        user: req.session.user
    });
});

// User logout
app.post("/api/logout", requireLogin, (req, res) => {
    req.session.destroy(error => {
        if (error) {
            console.error("Logout error:", error);

            return res.status(500).json({
                message: "Unable to log out."
            });
        }

        res.clearCookie("canteen.sid");

        res.status(200).json({
            message: "Logout successful."
        });
    });
});

// Administrator creates staff accounts
app.post("/api/admin/staff", requireAdmin, async (req, res) => {
    try {
        const { username, password } = req.body;

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            !/^[a-zA-Z0-9_]{3,30}$/.test(username.trim()) ||
            password.length < 8 ||
            password.length > 72
        ) {
            return res.status(400).json({
                message: "Invalid staff username or password."
            });
        }

        const users = readUsers();

        if (users.some(
            user =>
                user.username.toLowerCase() === username.trim().toLowerCase()
        )) {
            return res.status(409).json({
                message: "Username is already registered."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const newStaff = {
            id: users.length
                ? Math.max(...users.map(user => user.id)) + 1
                : 1,
            username: username.trim(),
            passwordHash,
            role: "staff",
            createdAt: new Date().toISOString()
        };

        users.push(newStaff);
        saveUsers(users);

        res.status(201).json({
            message: "Staff account created successfully.",
            user: publicUser(newStaff)
        });
    } catch (error) {
        console.error("Staff creation error:", error);

        res.status(500).json({
            message: "Unable to create staff account."
        });
    }
});

// Public menu: customers see available items; staff can see all items.
app.get("/api/menu", (req, res) => {
    try {
        const items = readMenu();
        const isStaff = ["staff", "admin"].includes(req.session.user?.role);
        res.status(200).json(isStaff ? items : items.filter(item => item.available));
    } catch (error) {
        res.status(500).json({ message: "Unable to retrieve menu." });
    }
});

// Staff and administrators can create menu items.
app.post("/api/menu", requireStaff, (req, res) => {
    try {
        const { name, price, available = true } = req.body;
        if (!validateMenuItem(name, price, available)) {
            return res.status(400).json({ message: "Enter a valid item name, price, and availability." });
        }
        const items = readMenu();
        if (items.some(item => item.name.toLowerCase() === name.trim().toLowerCase())) {
            return res.status(409).json({ message: "A menu item with that name already exists." });
        }
        const item = {
            id: items.length ? Math.max(...items.map(entry => entry.id)) + 1 : 1,
            name: name.trim(),
            price: Math.round(price * 100) / 100,
            available
        };
        items.push(item);
        saveMenu(items);
        res.status(201).json({ message: "Menu item added successfully.", item });
    } catch (error) {
        console.error("Menu creation error:", error);
        res.status(500).json({ message: "Unable to add menu item." });
    }
});

// Staff and administrators can edit menu items.
app.patch("/api/menu/:id", requireStaff, (req, res) => {
    try {
        const id = Number(req.params.id);
        const { name, price, available } = req.body;
        if (!Number.isInteger(id) || id < 1 || !validateMenuItem(name, price, available)) {
            return res.status(400).json({ message: "Enter valid menu item details." });
        }
        const items = readMenu();
        const item = items.find(entry => entry.id === id);
        if (!item) return res.status(404).json({ message: "Menu item not found." });
        if (items.some(entry => entry.id !== id && entry.name.toLowerCase() === name.trim().toLowerCase())) {
            return res.status(409).json({ message: "A menu item with that name already exists." });
        }
        item.name = name.trim();
        item.price = Math.round(price * 100) / 100;
        item.available = available;
        saveMenu(items);
        res.status(200).json({ message: "Menu item updated successfully.", item });
    } catch (error) {
        console.error("Menu update error:", error);
        res.status(500).json({ message: "Unable to update menu item." });
    }
});

// Staff and administrators can delete menu items.
app.delete("/api/menu/:id", requireStaff, (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({ message: "Invalid menu item ID." });
        }
        const items = readMenu();
        const remaining = items.filter(item => item.id !== id);
        if (remaining.length === items.length) {
            return res.status(404).json({ message: "Menu item not found." });
        }
        saveMenu(remaining);
        res.status(200).json({ message: "Menu item deleted successfully." });
    } catch (error) {
        console.error("Menu deletion error:", error);
        res.status(500).json({ message: "Unable to delete menu item." });
    }
});

// Existing order listing
app.get("/api/orders", requireAdmin, (req, res) => {
    try {
        const status = req.query.status;
        let orders = readOrders();

        if (status) {
            orders = orders.filter(order =>
                order.status.toLowerCase() === status.toLowerCase()
            );
        }

        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve orders."
        });
    }
});

// Customer order history is restricted to the signed-in customer.
app.get("/api/my-orders", requireLogin, (req, res) => {
    try {
        if (req.session.user.role !== "customer") {
            return res.status(403).json({
                message: "Customer access is required to view personal orders."
            });
        }

        const customerOrders = readOrders()
            .filter(order => order.userId === req.session.user.id)
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

        res.status(200).json(customerOrders);
    } catch (error) {
        console.error("Customer order history error:", error);
        res.status(500).json({
            message: "Unable to retrieve your orders."
        });
    }
});

app.post("/api/orders", requireLogin, (req, res) => {
    try {
        if (req.session.user.role !== "customer") {
            return res.status(403).json({
                message: "Only customer accounts can place orders."
            });
        }

        const { product, quantity } = req.body;
        const customerName = req.session.user.username;

        if (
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

        const selectedProduct = readMenu().find(item =>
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
            userId: req.session.user.id,
            customerName,
            createdAt: new Date().toISOString(),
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
    } catch (error) {
        console.error("Order creation error:", error);

        res.status(500).json({
            message: "Unable to submit order."
        });
    }
});

// Protected administrator/staff order listing
app.get("/api/admin/orders", requireAdmin, (req, res) => {
    try {
        const orders = readOrders();

        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve orders."
        });
    }
});

// Administrator updates an order status
app.patch("/api/admin/orders/:id/status", requireAdmin, (req, res) => {
    try {
        const allowedStatuses = [
            "Pending",
            "Preparing",
            "Ready",
            "Completed"
        ];

        const orderId = Number(req.params.id);
        const { status } = req.body;

        if (!Number.isInteger(orderId) ||
            !allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid order ID or status."
            });
        }

        const orders = readOrders();
        const order = orders.find(item => item.id === orderId);

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        order.status = status;
        saveOrders(orders);

        res.json({
            message: "Order status updated successfully.",
            order
        });
    } catch (error) {
        console.error("Status update error:", error);

        res.status(500).json({
            message: "Unable to update order status."
        });
    }
});

// Start application after administrator setup
async function startServer() {
    try {
        await createInitialAdmin();

        app.listen(PORT, () => {
            console.log(
                `Canteen app running at http://localhost:${PORT}`
            );
        });
    } catch (error) {
        console.error("Unable to start application:", error.message);
        process.exit(1);
    }
}

startServer();

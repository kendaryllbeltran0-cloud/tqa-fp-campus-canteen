(() => {
    "use strict";

    let selectedPrice = 0;
    let currentUser = null;

    const byId = (id) => document.getElementById(id);

    function setMessage(element, message, isError = false) {
        element.textContent = message;
        element.classList.toggle("error", isError);
    }

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...(options.headers || {})
            }
        });

        let result = {};
        try {
            result = await response.json();
        } catch {
            throw new Error("The server returned an invalid response.");
        }

        if (!response.ok) {
            throw new Error(result.message || `Request failed (${response.status}).`);
        }
        return result;
    }

    function updateAccount(user) {
        currentUser = user || null;
        const status = byId("account-status");
        const logout = byId("logout-button");
        const isCustomer = currentUser?.role === "customer";
        const isAdmin = currentUser?.role === "admin";

        if (currentUser) {
            status.textContent = `Signed in as ${currentUser.username} (${currentUser.role}).`;
            logout.classList.remove("hidden");
        } else {
            status.textContent = "You are browsing as a guest.";
            logout.classList.add("hidden");
        }

        byId("my-orders").classList.toggle("hidden", !isCustomer);
        byId("my-orders-nav").classList.toggle("hidden", !isCustomer);
        byId("admin-dashboard").classList.toggle("hidden", !isAdmin);
        byId("admin-nav").classList.toggle("hidden", !isAdmin);
        byId("account").classList.toggle("hidden", Boolean(currentUser));

        if (isCustomer) {
            byId("customer-name").value = currentUser.username;
            byId("orders-message").textContent = "Loading your orders...";
            loadMyOrders();
        } else {
            byId("orders-list").replaceChildren();
        }

        if (isAdmin) {
            byId("admin-orders-message").textContent = "Loading orders...";
            loadAdminOrders();
        } else {
            byId("admin-orders-list").replaceChildren();
        }

        const orderForm = byId("customer-order");
        orderForm.querySelectorAll("input, button[type='submit']").forEach((control) => {
            control.disabled = !isCustomer;
        });
        if (!isCustomer) {
            byId("order-message").textContent = "Please log in with a customer account before placing an order.";
        } else if (byId("order-message").textContent.includes("Please log in")) {
            byId("order-message").textContent = "";
        }
    }

    async function loadAdminOrders() {
        if (currentUser?.role !== "admin") return;
        const message = byId("admin-orders-message");
        const container = byId("admin-orders-list");
        try {
            const orders = await apiRequest("/api/admin/orders");
            container.replaceChildren();
            if (!orders.length) {
                message.textContent = "There are no customer orders yet.";
                return;
            }
            message.textContent = `${orders.length} order(s) found.`;
            orders.forEach((order) => {
                const card = document.createElement("article");
                card.className = "panel order-history-card";
                const heading = document.createElement("h3");
                heading.textContent = `Order #${order.id}`;
                card.appendChild(heading);

                [
                    `Customer: ${order.customerName}`,
                    `Product: ${order.product}`,
                    `Quantity: ${order.quantity}`,
                    `Total: ₱${Number(order.total).toFixed(2)}`,
                    `Date: ${order.createdAt ? new Date(order.createdAt).toLocaleString() : "Date unavailable"}`,
                    `Current status: ${order.status}`
                ].forEach((value) => {
                    const p = document.createElement("p");
                    p.textContent = value;
                    card.appendChild(p);
                });

                const label = document.createElement("label");
                label.textContent = "Update status";
                const select = document.createElement("select");
                ["Pending", "Preparing", "Ready", "Completed"].forEach((value) => {
                    const option = document.createElement("option");
                    option.value = value;
                    option.textContent = value;
                    select.appendChild(option);
                });
                select.value = order.status;
                const updateButton = document.createElement("button");
                updateButton.type = "button";
                updateButton.className = "button";
                updateButton.textContent = "Save Status";
                updateButton.addEventListener("click", async () => {
                    updateButton.disabled = true;
                    try {
                        await apiRequest(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, {
                            method: "PATCH",
                            body: JSON.stringify({ status: select.value })
                        });
                        message.textContent = `Order #${order.id} status updated to ${select.value}.`;
                        await loadAdminOrders();
                    } catch (error) {
                        message.textContent = error.message;
                        message.classList.add("error");
                    } finally {
                        updateButton.disabled = false;
                    }
                });
                card.append(label, select, updateButton);
                container.appendChild(card);
            });
        } catch (error) {
            message.textContent = error.message;
            message.classList.add("error");
        }
    }

    byId("refresh-admin-orders").addEventListener("click", loadAdminOrders);

    byId("create-staff-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        if (currentUser?.role !== "admin") return;
        const form = event.currentTarget;
        const button = form.querySelector('button[type="submit"]');
        const message = byId("staff-message");
        button.disabled = true;
        try {
            const result = await apiRequest("/api/admin/staff", {
                method: "POST",
                body: JSON.stringify({
                    username: byId("staff-username").value.trim(),
                    password: byId("staff-password").value
                })
            });
            message.textContent = result.message || "Staff account created.";
            message.classList.remove("error");
            form.reset();
        } catch (error) {
            message.textContent = error.message;
            message.classList.add("error");
        } finally {
            button.disabled = false;
        }
    });

    function renderMyOrders(orders) {
        const container = byId("orders-list");
        container.replaceChildren();

        if (!orders.length) {
            byId("orders-message").textContent = "You have no orders yet.";
            return;
        }

        byId("orders-message").textContent = `${orders.length} order(s) found.`;
        orders.forEach((order) => {
            const card = document.createElement("article");
            card.className = "panel order-history-card";
            const title = document.createElement("h3");
            title.textContent = `Order #${order.id}`;
            card.appendChild(title);

            const date = order.createdAt ? new Date(order.createdAt).toLocaleString() : "Date unavailable";
            const details = [
                `Product: ${order.product}`,
                `Quantity: ${order.quantity}`,
                `Total: ₱${Number(order.total).toFixed(2)}`,
                `Date: ${date}`,
                `Status: ${order.status}`
            ];
            details.forEach((detail) => {
                const paragraph = document.createElement("p");
                paragraph.textContent = detail;
                card.appendChild(paragraph);
            });
            container.appendChild(card);
        });
    }

    async function loadMyOrders() {
        if (currentUser?.role !== "customer") return;
        try {
            const orders = await apiRequest("/api/my-orders");
            renderMyOrders(orders);
        } catch (error) {
            byId("orders-message").textContent = error.message;
            byId("orders-message").classList.add("error");
        }
    }

    byId("refresh-orders").addEventListener("click", loadMyOrders);

    async function checkSession() {
        try {
            const result = await apiRequest("/api/me");
            updateAccount(result.user);
        } catch {
            updateAccount(null);
        }
    }

    byId("login-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = form.querySelector('button[type="submit"]');
        const message = byId("login-message");
        setMessage(message, "");
        button.disabled = true;
        button.textContent = "Logging in...";

        try {
            const result = await apiRequest("/api/login", {
                method: "POST",
                body: JSON.stringify({
                    username: byId("login-username").value.trim(),
                    password: byId("login-password").value
                })
            });
            updateAccount(result.user);
            form.reset();
            setMessage(message, result.message || "Login successful.");
        } catch (error) {
            setMessage(message, error.message, true);
        } finally {
            button.disabled = false;
            button.textContent = "Log in";
        }
    });

    byId("register-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = form.querySelector('button[type="submit"]');
        const message = byId("register-message");
        setMessage(message, "");
        button.disabled = true;
        button.textContent = "Creating account...";

        try {
            const result = await apiRequest("/api/register", {
                method: "POST",
                body: JSON.stringify({
                    username: byId("register-username").value.trim(),
                    password: byId("register-password").value
                })
            });
            form.reset();
            setMessage(message, `${result.message} You can now log in.`);
            byId("login-username").value = result.user.username;
            byId("login-username").focus();
        } catch (error) {
            setMessage(message, error.message, true);
        } finally {
            button.disabled = false;
            button.textContent = "Create account";
        }
    });

    byId("logout-button").addEventListener("click", async () => {
        try {
            const result = await apiRequest("/api/logout", { method: "POST" });
            updateAccount(null);
            setMessage(byId("login-message"), result.message || "Logged out.");
        } catch (error) {
            setMessage(byId("login-message"), error.message, true);
        }
    });

    document.querySelectorAll("[data-product]").forEach((button) => {
        button.addEventListener("click", () => {
            const product = button.dataset.product;
            selectedPrice = Number(button.dataset.price);
            byId("product").value = product;
            byId("price").value = `₱${selectedPrice.toFixed(2)}`;
            byId("quantity").value = "1";
            calculateTotal();
            byId("order-message").textContent = "";
            byId("confirmation").classList.add("hidden");
            byId("order-form").scrollIntoView({ behavior: "smooth" });
        });
    });

    function calculateTotal() {
        const quantity = Number(byId("quantity").value);
        const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= 50;
        byId("total").textContent = validQuantity && selectedPrice > 0
            ? (selectedPrice * quantity).toFixed(2)
            : "0.00";
    }

    byId("quantity").addEventListener("input", calculateTotal);

    byId("customer-order").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = byId("submit-button");
        const message = byId("order-message");
        const confirmation = byId("confirmation");
        const product = byId("product").value;
        const quantity = Number(byId("quantity").value);

        confirmation.classList.add("hidden");
        setMessage(message, "");

        if (currentUser?.role !== "customer") {
            setMessage(message, "Please log in with a customer account before placing an order.", true);
            return;
        }

        if (!product || selectedPrice <= 0 ||
            !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
            setMessage(message, "Please select a product and enter a valid quantity (1–50).", true);
            return;
        }

        button.disabled = true;
        button.textContent = "Submitting...";
        try {
            const result = await apiRequest("/api/orders", {
                method: "POST",
                body: JSON.stringify({ product, quantity })
            });
            const order = result.order;
            const heading = document.createElement("h3");
            heading.textContent = "Order submitted successfully!";
            confirmation.replaceChildren(heading);

            const details = [
                `Order ID: ${order.id}`,
                `Customer: ${order.customerName}`,
                `Product: ${order.product}`,
                `Quantity: ${order.quantity}`,
                `Total: ₱${Number(order.total).toFixed(2)}`,
                `Status: ${order.status}`
            ];
            details.forEach((detail) => {
                const paragraph = document.createElement("p");
                paragraph.textContent = detail;
                confirmation.appendChild(paragraph);
            });
            confirmation.classList.remove("hidden");

            form.reset();
            selectedPrice = 0;
            byId("product").value = "";
            byId("price").value = "";
            byId("total").textContent = "0.00";
            if (currentUser?.role === "customer") {
                byId("customer-name").value = currentUser.username;
            }
            setMessage(message, "");
            await loadMyOrders();
        } catch (error) {
            setMessage(message, `Order failed: ${error.message}`, true);
        } finally {
            button.disabled = false;
            button.textContent = "Submit order";
        }
    });

    checkSession();
})();

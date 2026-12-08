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

        if (currentUser) {
            status.textContent = `Signed in as ${currentUser.username} (${currentUser.role}).`;
            logout.classList.remove("hidden");
            if (currentUser.role === "customer") {
                byId("customer-name").value = currentUser.username;
            }
        } else {
            status.textContent = "You are browsing as a guest.";
            logout.classList.add("hidden");
        }
    }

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
        const customerName = byId("customer-name").value.trim();
        const product = byId("product").value;
        const quantity = Number(byId("quantity").value);

        confirmation.classList.add("hidden");
        setMessage(message, "");

        if (!customerName || !product || selectedPrice <= 0 ||
            !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
            setMessage(message, "Please select a product and enter a valid name and quantity (1–50).", true);
            return;
        }

        button.disabled = true;
        button.textContent = "Submitting...";
        try {
            const result = await apiRequest("/api/orders", {
                method: "POST",
                body: JSON.stringify({ customerName, product, quantity })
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
        } catch (error) {
            setMessage(message, `Order failed: ${error.message}`, true);
        } finally {
            button.disabled = false;
            button.textContent = "Submit order";
        }
    });

    checkSession();
})();

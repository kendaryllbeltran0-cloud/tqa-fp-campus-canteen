
function calculateTotal(price, quantity) {
    if (!Number.isFinite(price) || price <= 0) {
        throw new Error("Invalid price");
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        throw new Error("Invalid quantity");
    }

    return Number((price * quantity).toFixed(2));
}

function validateOrder(order) {
    if (!order.customerName || !order.customerName.trim()) {
        return { valid: false, message: "Customer name is required" };
    }

    if (!order.product || !order.product.trim()) {
        return { valid: false, message: "Product is required" };
    }

    if (!Number.isFinite(order.price) || order.price <= 0) {
        return { valid: false, message: "Invalid price" };
    }

    if (!Number.isInteger(order.quantity) ||
        order.quantity < 1 ||
        order.quantity > 50) {
        return { valid: false, message: "Invalid quantity" };
    }

    return { valid: true, message: "Order is valid" };
}

module.exports = { calculateTotal, validateOrder };


const test = require("node:test");
const assert = require("node:assert/strict");

const {
    calculateTotal,
    validateOrder
} = require("../../app/order-logic");

// Test 1: Calculate the correct total
test("calculates total price correctly", () => {
    assert.equal(calculateTotal(85, 3), 255);
});

// Test 2: Reject quantity zero
test("rejects quantity zero", () => {
    assert.throws(() => calculateTotal(85, 0), /Invalid quantity/);
});

// Test 3: Reject quantity above 50
test("rejects quantity above 50", () => {
    assert.throws(() => calculateTotal(85, 51), /Invalid quantity/);
});

// Test 4: Reject missing customer name
test("rejects missing customer name", () => {
    const result = validateOrder({
        customerName: "",
        product: "Chicken Rice Meal",
        price: 85,
        quantity: 2
    });

    assert.equal(result.valid, false);
    assert.equal(result.message, "Customer name is required");
});

// Test 5: Accept a valid order
test("accepts a valid order", () => {
    const result = validateOrder({
        customerName: "Test Student",
        product: "Chicken Rice Meal",
        price: 85,
        quantity: 2
    });

    assert.equal(result.valid, true);
});

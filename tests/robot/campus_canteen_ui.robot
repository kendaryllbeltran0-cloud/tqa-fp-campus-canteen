*** Settings ***
Library    SeleniumLibrary
Suite Setup    Open Browser    http://localhost:3000    Chrome
Suite Teardown    Close All Browsers

*** Test Cases ***
TC-F03 Display Available Menu Items
    [Documentation]    Verify that available menu items are displayed.
    Wait Until Page Contains    Chicken Rice Meal
    Wait Until Page Contains    Ham Sandwich
    Wait Until Page Contains    French Fries
    Wait Until Page Contains    Chicken Burger
    Wait Until Page Contains    Iced Tea
    Wait Until Page Contains    Bottled Water

TC-F08 Select A Menu Item
    [Documentation]    Verify that a customer can select a menu item.
    Scroll Element Into View    xpath=//button[contains(@onclick,"selectProduct('Chicken Burger'")]
    Click Element    xpath=//button[contains(@onclick,"selectProduct('Chicken Burger'")]
    Wait Until Element Is Visible    id=product
    ${product}=    Get Value    id=product
    Should Be Equal    ${product}    Chicken Burger
    ${price}=    Get Value    id=price
    Should Be Equal    ${price}    ₱65.00

TC-F09 Calculate Order Total
    [Documentation]    Verify that the order total is calculated from price and quantity.
    Execute JavaScript    window.scrollTo(0, 0)
    Execute JavaScript    document.querySelector('button[onclick*="selectProduct(\\'Chicken Burger\\'"]').click()
    Wait Until Element Is Visible    id=quantity
    Clear Element Text    id=quantity
    Input Text    id=quantity    2
    ${total}=    Get Text    id=total
    Should Be Equal    ${total}    130.00

TC-F12 Quantity Below Minimum
    [Documentation]    Verify that a quantity below the minimum value is rejected.
    Execute JavaScript    window.scrollTo(0, 0)
    Execute JavaScript    document.querySelector('button[onclick*="selectProduct(\\'Chicken Burger\\'"]').click()
    Wait Until Element Is Visible    id=quantity
    Clear Element Text    id=quantity
    Input Text    id=quantity    0
    ${valid}=    Execute JavaScript    return document.getElementById("quantity").checkValidity();
    Should Be Equal    ${valid}    ${False}

TC-F13 Minimum Quantity
    [Documentation]    Verify that the minimum quantity of 1 is accepted.
    Execute JavaScript    window.scrollTo(0, 0)
    Execute JavaScript    document.querySelector('button[onclick*="selectProduct(\\'Chicken Burger\\'"]').click()
    Wait Until Element Is Visible    id=quantity
    Clear Element Text    id=quantity
    Input Text    id=quantity    1
    ${quantity}=    Get Value    id=quantity
    Should Be Equal    ${quantity}    1
    ${total}=    Get Text    id=total
    Should Be Equal    ${total}    65.00

TC-F16 Valid Order Submission
    [Documentation]    Verify that a valid customer order can be submitted.
    Execute JavaScript    window.scrollTo(0, 0)
    Execute JavaScript    document.querySelector('button[onclick*="selectProduct(\\'Chicken Burger\\'"]').click()
    Wait Until Element Is Visible    id=customer-name
    Input Text    id=customer-name    Andrew Robot Test
    Clear Element Text    id=quantity
    Input Text    id=quantity    2
    ${total}=    Get Text    id=total
    Should Be Equal    ${total}    130.00
    Execute JavaScript    document.getElementById("submit-button").click()
    Wait Until Element Contains    id=confirmation    Order Submitted Successfully!    10s
    Element Should Contain    id=confirmation    Order Submitted Successfully!

TC-NF01 Page Load Performance
    [Documentation]    Verify that the canteen website loads within 3 seconds.
    Go To    http://localhost:3000
    ${load_time}=    Execute JavaScript    return performance.getEntriesByType('navigation')[0].loadEventEnd / 1000;
    Log To Console    Page Load Time: ${load_time} seconds
    Should Be True    ${load_time} < 3
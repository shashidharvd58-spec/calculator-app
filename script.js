(() => {
  "use strict";

  const OPERATOR_SYMBOLS = {
    "+": "+",
    "-": "−",
    "*": "×",
    "/": "÷",
  };

  const MAX_DIGITS = 15;

  const state = {
    currentInput: "0",
    previousValue: null,
    operator: null,
    waitingForOperand: false,
    lastOperand: null,
    lastOperator: null,
    error: false,
    history: [],
  };

  const expressionDisplay = document.getElementById("expressionDisplay");
  const resultDisplay = document.getElementById("resultDisplay");
  const clearBtn = document.getElementById("clearBtn");
  const keypad = document.querySelector(".keypad");
  const operatorButtons = document.querySelectorAll('[data-action="operator"]');
  const themeToggle = document.getElementById("themeToggle");
  const historyToggle = document.getElementById("historyToggle");
  const historyPanel = document.getElementById("historyPanel");
  const historyList = document.getElementById("historyList");
  const historyEmpty = document.getElementById("historyEmpty");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");

  /**
   * Formats a finite number into a clean string without binary float artifacts.
   */
  function formatNumber(value) {
    if (!Number.isFinite(value)) {
      return "Error";
    }
    const normalized = Object.is(value, -0) ? 0 : value;
    const rounded = Number.parseFloat(normalized.toPrecision(12));
    const str = String(rounded);
    if (str.length > MAX_DIGITS) {
      return rounded.toExponential(6).replace(/\.?0+e/, "e");
    }
    return str;
  }

  /**
   * Formats a numeric input string with grouping commas for display.
   */
  function formatDisplayString(raw) {
    if (raw === "Error" || raw === "Cannot divide by 0") {
      return raw;
    }
    if (raw.includes("e")) {
      return raw;
    }
    const [intPart, decPart] = raw.split(".");
    const isNegative = intPart.startsWith("-");
    const digits = isNegative ? intPart.slice(1) : intPart;
    const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const signed = isNegative ? `-${grouped}` : grouped;
    return decPart !== undefined ? `${signed}.${decPart}` : signed;
  }

  function calculate(left, operator, right) {
    switch (operator) {
      case "+":
        return left + right;
      case "-":
        return left - right;
      case "*":
        return left * right;
      case "/":
        if (right === 0) {
          return null;
        }
        return left / right;
      default:
        return right;
    }
  }

  function resetAll() {
    state.currentInput = "0";
    state.previousValue = null;
    state.operator = null;
    state.waitingForOperand = false;
    state.lastOperand = null;
    state.lastOperator = null;
    state.error = false;
    expressionDisplay.textContent = "\u00a0";
  }

  function handleClear() {
    if (state.error || (state.currentInput === "0" && state.operator === null)) {
      resetAll();
    } else if (state.waitingForOperand) {
      resetAll();
    } else {
      state.currentInput = "0";
      if (state.previousValue === null) {
        expressionDisplay.textContent = "\u00a0";
      }
    }
    render();
  }

  function handleDigit(digit) {
    if (state.error) {
      resetAll();
    }
    if (state.waitingForOperand) {
      state.currentInput = digit;
      state.waitingForOperand = false;
    } else if (state.currentInput === "0") {
      state.currentInput = digit;
    } else if (state.currentInput.replace(/[-.]/g, "").length < MAX_DIGITS) {
      state.currentInput += digit;
    }
    render();
  }

  function handleDecimal() {
    if (state.error) {
      resetAll();
    }
    if (state.waitingForOperand) {
      state.currentInput = "0.";
      state.waitingForOperand = false;
    } else if (!state.currentInput.includes(".")) {
      state.currentInput += ".";
    }
    render();
  }

  function handleBackspace() {
    if (state.error) {
      resetAll();
      render();
      return;
    }
    if (state.waitingForOperand) {
      return;
    }
    if (
      state.currentInput.length <= 1 ||
      (state.currentInput.length === 2 && state.currentInput.startsWith("-"))
    ) {
      state.currentInput = "0";
    } else {
      state.currentInput = state.currentInput.slice(0, -1);
    }
    render();
  }

  function handleToggleSign() {
    if (state.error || state.currentInput === "0") {
      return;
    }
    state.currentInput = state.currentInput.startsWith("-")
      ? state.currentInput.slice(1)
      : `-${state.currentInput}`;
    render();
  }

  function handlePercent() {
    if (state.error) {
      return;
    }
    const current = Number.parseFloat(state.currentInput);
    const value =
      state.previousValue !== null &&
      (state.operator === "+" || state.operator === "-")
        ? (state.previousValue * current) / 100
        : current / 100;
    state.currentInput = formatNumber(value);
    state.waitingForOperand = false;
    render();
  }

  function handleOperator(nextOperator) {
    if (state.error) {
      return;
    }

    const inputValue = Number.parseFloat(state.currentInput);

    if (state.operator && state.waitingForOperand) {
      state.operator = nextOperator;
      expressionDisplay.textContent = `${formatDisplayString(
        formatNumber(state.previousValue)
      )} ${OPERATOR_SYMBOLS[nextOperator]}`;
      render();
      return;
    }

    if (state.previousValue === null) {
      state.previousValue = inputValue;
    } else if (state.operator) {
      const result = calculate(state.previousValue, state.operator, inputValue);
      if (result === null || !Number.isFinite(result)) {
        triggerError(result === null ? "Cannot divide by 0" : "Error");
        return;
      }
      state.previousValue = result;
      state.currentInput = formatNumber(result);
    }

    state.operator = nextOperator;
    state.waitingForOperand = true;
    state.lastOperand = null;
    state.lastOperator = null;
    expressionDisplay.textContent = `${formatDisplayString(
      formatNumber(state.previousValue)
    )} ${OPERATOR_SYMBOLS[nextOperator]}`;
    render();
  }

  function handleEquals() {
    if (state.error) {
      return;
    }

    let left;
    let operator;
    let right;

    if (state.operator !== null && state.previousValue !== null) {
      left = state.previousValue;
      operator = state.operator;
      right = Number.parseFloat(state.currentInput);
      state.lastOperand = right;
      state.lastOperator = operator;
    } else if (state.lastOperator !== null && state.lastOperand !== null) {
      left = Number.parseFloat(state.currentInput);
      operator = state.lastOperator;
      right = state.lastOperand;
    } else {
      return;
    }

    const result = calculate(left, operator, right);
    if (result === null || !Number.isFinite(result)) {
      triggerError(result === null ? "Cannot divide by 0" : "Error");
      return;
    }

    const exprText = `${formatDisplayString(formatNumber(left))} ${
      OPERATOR_SYMBOLS[operator]
    } ${formatDisplayString(formatNumber(right))} =`;
    const formattedResult = formatNumber(result);

    expressionDisplay.textContent = exprText;
    state.currentInput = formattedResult;
    state.previousValue = null;
    state.operator = null;
    state.waitingForOperand = true;

    addHistoryEntry(exprText, formattedResult);
    render();
  }

  function triggerError(message) {
    state.error = true;
    state.currentInput = message;
    state.previousValue = null;
    state.operator = null;
    state.waitingForOperand = true;
    expressionDisplay.textContent = "\u00a0";
    render();
  }

  function addHistoryEntry(expression, result) {
    state.history.unshift({ expression, result });
    if (state.history.length > 25) {
      state.history.pop();
    }
    renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = "";
    historyEmpty.hidden = state.history.length > 0;

    for (const entry of state.history) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      btn.innerHTML = `
        <span class="history-expr"></span>
        <span class="history-val"></span>
      `;
      btn.querySelector(".history-expr").textContent = entry.expression;
      btn.querySelector(".history-val").textContent = formatDisplayString(entry.result);
      btn.addEventListener("click", () => {
        state.error = false;
        state.currentInput = entry.result;
        state.waitingForOperand = false;
        toggleHistory(false);
        render();
      });
      li.appendChild(btn);
      historyList.appendChild(li);
    }
  }

  function render() {
    const displayed = formatDisplayString(state.currentInput);
    resultDisplay.textContent = displayed;
    resultDisplay.classList.toggle("error", state.error);
    resultDisplay.classList.toggle(
      "compact",
      !state.error && displayed.length > 10
    );

    const hasPendingEntry =
      !state.error && state.currentInput !== "0" && !state.waitingForOperand;
    clearBtn.textContent = hasPendingEntry ? "C" : "AC";

    operatorButtons.forEach((btn) => {
      const isActive =
        btn.dataset.value === state.operator && state.waitingForOperand;
      btn.classList.toggle("is-active", isActive);
    });
  }

  function dispatchAction(action, value) {
    switch (action) {
      case "digit":
        handleDigit(value);
        break;
      case "decimal":
        handleDecimal();
        break;
      case "operator":
        handleOperator(value);
        break;
      case "equals":
        handleEquals();
        break;
      case "clear":
        handleClear();
        break;
      case "backspace":
        handleBackspace();
        break;
      case "toggle-sign":
        handleToggleSign();
        break;
      case "percent":
        handlePercent();
        break;
    }
  }

  keypad.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) {
      return;
    }
    dispatchAction(button.dataset.action, button.dataset.value);
  });

  function flashButton(selector) {
    const btn = keypad.querySelector(selector);
    if (!btn) {
      return;
    }
    btn.classList.add("is-pressed");
    setTimeout(() => btn.classList.remove("is-pressed"), 110);
  }

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const { key } = event;

    if (/^[0-9]$/.test(key)) {
      event.preventDefault();
      flashButton(`[data-action="digit"][data-value="${key}"]`);
      handleDigit(key);
    } else if (key === ".") {
      event.preventDefault();
      flashButton('[data-action="decimal"]');
      handleDecimal();
    } else if (["+", "-", "*", "/"].includes(key)) {
      event.preventDefault();
      flashButton(`[data-action="operator"][data-value="${key}"]`);
      handleOperator(key);
    } else if (key === "Enter" || key === "=") {
      event.preventDefault();
      flashButton('[data-action="equals"]');
      handleEquals();
    } else if (key === "Backspace") {
      event.preventDefault();
      flashButton('[data-action="backspace"]');
      handleBackspace();
    } else if (key === "Escape" || key === "Delete") {
      event.preventDefault();
      flashButton('[data-action="clear"]');
      handleClear();
    } else if (key === "%") {
      event.preventDefault();
      flashButton('[data-action="percent"]');
      handlePercent();
    }
  });

  function toggleHistory(forceState) {
    const nextOpen =
      typeof forceState === "boolean" ? forceState : historyPanel.hidden;
    historyPanel.hidden = !nextOpen;
    historyToggle.setAttribute("aria-expanded", String(nextOpen));
  }

  historyToggle.addEventListener("click", () => toggleHistory());

  clearHistoryBtn.addEventListener("click", () => {
    state.history = [];
    renderHistory();
  });

  themeToggle.addEventListener("click", () => {
    const root = document.documentElement;
    const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = nextTheme;
    themeToggle.setAttribute(
      "aria-label",
      nextTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"
    );
  });

  render();
  renderHistory();
})();

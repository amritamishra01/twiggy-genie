
"use client";

import { useCallback, useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";
const TOKEN_KEY = "twiggy_genie_token";

type User = {
  id?: string;
  name?: string | null;
  email?: string | null;
  city?: string;
  diet?: string;
  defaultBudget?: number;
};

type CartItem = {
  id: string;
  dishId: string;
  quantity: number;
  unitPrice: number;
  dish?: {
    id: string;
    name: string;
    restaurant?: { name: string };
  };
};

type Cart = {
  items: CartItem[];
  total: number;
};

type OrderItem = {
  id: string;
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
};

type Order = {
  id: string;
  status: string;
  total: number;
  deliveryAddress?: string | null;
  createdAt: string;
  updatedAt?: string;
  items: OrderItem[];
};

type ToolCall = {
  name: string;
  arguments: unknown;
  result: string;
};

type PendingOrder = {
  confirmationId: string;
  total: number;
  items: {
    dishId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
  requiresAdditionalConfirmation: boolean;
};

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCall[];
  pendingOrder?: PendingOrder | null;
};

const suggestions = [
  {
    emoji: "🍕",
    title: "Find restaurants",
    prompt: "Find the best restaurants in my city.",
  },
  {
    emoji: "🥗",
    title: "Healthy food",
    prompt: "Suggest some healthy vegetarian meals.",
  },
  {
    emoji: "🌶️",
    title: "Something spicy",
    prompt: "Suggest some spicy South Indian dishes.",
  },
  {
    emoji: "💰",
    title: "Budget meals",
    prompt: "Find delicious meals under ₹300.",
  },
];

async function request(path: string, token: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

export default function Home() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState("VEG");
  const [allergens, setAllergens] = useState("");
  const [budget, setBudget] = useState("500");

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [cart, setCart] = useState<Cart>({ items: [], total: 0 });
  const [cartOpen, setCartOpen] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [highValueConfirmed, setHighValueConfirmed] = useState(false);
  const [notice, setNotice] = useState("");
  const [activeView, setActiveView] = useState<"chat" | "orders">("chat");
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  const refreshCart = useCallback(async (authToken: string) => {
    const data = await request("/api/cart", authToken);
    const items = data.items || data.cart?.items || [];
    const total =
      data.total ??
      items.reduce(
        (sum: number, item: CartItem) =>
          sum + item.unitPrice * item.quantity,
        0
      );

    setCart({ items, total });
  }, []);

  const refreshOrders = useCallback(async (authToken: string) => {
    setOrdersLoading(true);
    setOrdersError("");
    try {
      const data = await request("/api/orders", authToken);
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : "Could not load your orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  async function openOrderHistory() {
    setActiveView("orders");
    if (token) await refreshOrders(token);
  }

  async function cancelOrder(orderId: string) {
    if (!token || cancellingOrderId) return;
    const confirmed = window.confirm("Are you sure you want to cancel this order?");
    if (!confirmed) return;
    setCancellingOrderId(orderId);
    setOrdersError("");
    try {
      await request(`/api/orders/${encodeURIComponent(orderId)}/cancel`, token, {
        method: "POST",
        body: JSON.stringify({}),
      });
      await refreshOrders(token);
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : "Could not cancel this order.");
    } finally {
      setCancellingOrderId(null);
    }
  }

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
    setMessages([]);
    setOrders([]);
    setActiveView("chat");
    setCart({ items: [], total: 0 });
    setNotice("");
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (!savedToken) return;

    request("/api/users/me", savedToken)
      .then(async (data) => {
        setToken(savedToken);
        setUser(data.user || data);
        await refreshCart(savedToken);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
      });
  }, [refreshCart]);

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");

    try {
      const body =
        authMode === "signup"
          ? {
              name: name.trim() || undefined,
              email: email.trim(),
              password,
              city: city.trim(),
              diet,
              allergens: allergens
                .split(",")
                .map((item) => item.trim().toLowerCase())
                .filter(Boolean),
              defaultBudget: Number(budget),
            }
          : { email: email.trim(), password };

      const data = await fetch(`${API}/api/auth/${authMode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(result.message || "Authentication failed.");
        }
        return result;
      });

      if (!data.token) {
        throw new Error("The server did not return an authentication token.");
      }

      localStorage.setItem(TOKEN_KEY, data.token);
      setToken(data.token);
      setUser(data.user);
      setPassword("");
      setNotice(`Welcome${data.user?.name ? `, ${data.user.name}` : ""}!`);
      await refreshCart(data.token);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function sendMessage(message?: string) {
    const content = (message ?? input).trim();
    if (!content || !token || busy) return;

    const previousMessages = messages;
    setInput("");
    setBusy(true);
    setNotice("");

    setMessages((previous) => [
      ...previous,
      { id: Date.now(), role: "user", content },
    ]);

    try {
      const history = previousMessages
        .slice(-12)
        .map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          text: item.content,
        }));

      const data = await request("/api/agent/chat", token, {
        method: "POST",
        body: JSON.stringify({ message: content, history }),
      });

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: data.message || "I couldn't generate a response.",
          toolCalls: data.toolCalls || [],
          pendingOrder: data.pendingOrder || null,
        },
      ]);

      await refreshCart(token);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: "assistant",
          content:
            error instanceof Error
              ? `Sorry, I couldn't complete that request: ${error.message}`
              : "Sorry, something went wrong. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function confirmOrder(order: PendingOrder) {
    if (!token || placingOrder) return;

    if (order.requiresAdditionalConfirmation && !highValueConfirmed) {
      setNotice("Please confirm the additional amount before proceeding.");
      return;
    }

    setPlacingOrder(true);
    setNotice("");

    try {
      const data = await request("/api/orders/place", token, {
        method: "POST",
        body: JSON.stringify({
          confirmationId: order.confirmationId,
          highValueConfirmed: highValueConfirmed,
        }),
      });

      const orderId = data.order?.id || data.order?.orderId || "";

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now(),
          role: "assistant",
          content: `Your order has been placed successfully! 🎉${
            orderId ? `\n\nOrder ID: ${orderId}` : ""
          }\n\nThank you for ordering with Twiggy Genie.`,
        },
      ]);

      setHighValueConfirmed(false);
      await refreshCart(token);
      await refreshOrders(token);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not place your order."
      );
    } finally {
      setPlacingOrder(false);
    }
  }

  function startNewChat() {
    setMessages([]);
    setInput("");
    setNotice("");
    setHighValueConfirmed(false);
  }

  if (!token || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f9fc] px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-[#e9eaf0] bg-white p-7 shadow-xl shadow-purple-100/40">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#6c4cf1] text-3xl">
              🥬
            </div>
            <h1 className="text-2xl font-bold text-[#24213b]">
              Twiggy Genie
            </h1>
            <p className="mt-2 text-sm text-[#89899b]">
              Your AI-powered food ordering companion
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#f5f3fb] p-1">
            <button
              onClick={() => {
                setAuthMode("signup");
                setAuthError("");
              }}
              className={`rounded-lg py-2.5 text-sm font-semibold ${
                authMode === "signup"
                  ? "bg-white text-[#6848e9] shadow-sm"
                  : "text-[#89899b]"
              }`}
            >
              Create account
            </button>
            <button
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
              className={`rounded-lg py-2.5 text-sm font-semibold ${
                authMode === "login"
                  ? "bg-white text-[#6848e9] shadow-sm"
                  : "text-[#89899b]"
              }`}
            >
              Log in
            </button>
          </div>

          <form onSubmit={submitAuth} className="space-y-4">
            {authMode === "signup" && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#555166]">
                    Your name
                  </label>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Enter your name"
                    className="w-full rounded-xl border border-[#e5e3ee] px-4 py-3 text-sm outline-none focus:border-[#a995ff]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#555166]">
                    City
                  </label>
                  <input
                    required
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    placeholder="Bengaluru"
                    className="w-full rounded-xl border border-[#e5e3ee] px-4 py-3 text-sm outline-none focus:border-[#a995ff]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#555166]">
                    Food preference
                  </label>
                  <select
                    value={diet}
                    onChange={(event) => setDiet(event.target.value)}
                    className="w-full rounded-xl border border-[#e5e3ee] bg-white px-4 py-3 text-sm outline-none focus:border-[#a995ff]"
                  >
                    <option value="VEG">Vegetarian</option>
                    <option value="NONVEG">Non-vegetarian</option>
                    <option value="JAIN">Jain</option>
                    <option value="EGGETARIAN">Eggetarian</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#555166]">
                    Allergens (comma-separated)
                  </label>
                  <input
                    value={allergens}
                    onChange={(event) => setAllergens(event.target.value)}
                    placeholder="e.g. peanut, gluten"
                    className="w-full rounded-xl border border-[#e5e3ee] px-4 py-3 text-sm outline-none focus:border-[#a995ff]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#555166]">
                    Default food budget (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={budget}
                    onChange={(event) => setBudget(event.target.value)}
                    required
                    className="w-full rounded-xl border border-[#e5e3ee] px-4 py-3 text-sm outline-none focus:border-[#a995ff]"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#555166]">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#e5e3ee] px-4 py-3 text-sm outline-none focus:border-[#a995ff]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#555166]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl border border-[#e5e3ee] px-4 py-3 text-sm outline-none focus:border-[#a995ff]"
              />
            </div>

            {authError && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-xl bg-[#6c4cf1] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#5636d9] disabled:opacity-50"
            >
              {authLoading
                ? "Please wait..."
                : authMode === "signup"
                  ? "Create my account"
                  : "Log in"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#a1a0ae]">
            Your food preferences and allergens help us filter unsafe dishes.
          </p>
        </div>
      </main>
    );
  }

  const itemCount = cart.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <main className="flex h-screen min-h-[600px] overflow-hidden bg-[#f8f9fc]">
      <aside className="hidden w-[250px] shrink-0 flex-col border-r border-[#e9eaf0] bg-white p-5 md:flex">
        <div className="mb-9 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6c4cf1] text-2xl shadow-lg shadow-purple-200">
            🥬
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#24213b]">
              Twiggy Genie
            </h1>
            <p className="text-xs text-[#89899b]">
              Your AI food assistant
            </p>
          </div>
        </div>

        <button
          onClick={startNewChat}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#6c4cf1] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#5636d9]"
        >
          <span className="text-lg">＋</span>
          New conversation
        </button>

        <div className="mt-9">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[#a0a0af]">
            Workspace
          </p>
          <button
            type="button"
            onClick={() => setActiveView("chat")}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${activeView === "chat" ? "bg-[#f3f0ff] text-[#6243e8]" : "text-[#77788b] hover:bg-[#faf9ff]"}`}
          >
            <span>💬</span>
            Current chat
          </button>
          <button
            type="button"
            onClick={openOrderHistory}
            className={`mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${activeView === "orders" ? "bg-[#f3f0ff] text-[#6243e8]" : "text-[#77788b] hover:bg-[#faf9ff]"}`}
          >
            <span>🛍️</span>
            Your orders
          </button>
        </div>

        <div className="mt-auto rounded-2xl bg-[#f7f5ff] p-4">
          <p className="mb-1 text-sm font-semibold text-[#4c37a8]">
            Hello, {user.name || "Food lover"}!
          </p>
          <p className="text-xs leading-5 text-[#77718f]">
            {user.city || "Your city"} · {user.diet || "Diet not set"}
          </p>
          <button
            onClick={logout}
            className="mt-4 text-xs font-semibold text-[#6848e9] hover:underline"
          >
            Log out
          </button>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[76px] shrink-0 items-center justify-between border-b border-[#e9eaf0] bg-white px-5 md:px-8">
          <div>
            <h2 className="font-semibold text-[#27243b]">
              {activeView === "orders" ? "Your orders" : "Your food companion"}
            </h2>
            <p className="mt-1 text-xs text-[#9999a8]">
              {activeView === "orders" ? "View and manage your previous orders" : "Discover something delicious today"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-[#89899b] sm:inline">
              {user.city}
            </span>
            <button
              onClick={() => setCartOpen(!cartOpen)}
              className="flex items-center gap-2 rounded-xl border border-[#e9eaf0] px-4 py-2.5 text-sm font-semibold text-[#39354c] transition hover:bg-[#f7f5ff]"
            >
              <span>🛒</span>
              <span className="hidden sm:inline">Your cart</span>
              <span className="rounded-full bg-[#eee9ff] px-2 py-0.5 text-xs text-[#6848e9]">
                {itemCount}
              </span>
            </button>
            <button
              onClick={logout}
              className="rounded-xl border border-[#e9eaf0] px-3 py-2.5 text-xs font-semibold text-[#77718f] hover:bg-[#f7f5ff]"
            >
              Log out
            </button>
          </div>
        </header>

        <div className="chat-scrollbar flex-1 overflow-y-auto px-4 py-8 md:px-10">
          {activeView === "orders" ? (
            <div className="mx-auto max-w-3xl">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#27243b]">Order history</h2>
                  <p className="mt-1 text-sm text-[#89899b]">Orders placed using your account.</p>
                </div>
                <button
                  type="button"
                  onClick={() => refreshOrders(token)}
                  disabled={ordersLoading}
                  className="rounded-xl border border-[#e5e3ee] bg-white px-4 py-2 text-xs font-semibold text-[#6848e9] hover:bg-[#f7f5ff] disabled:opacity-50"
                >
                  {ordersLoading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {ordersError && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{ordersError}</div>
              )}

              {ordersLoading && orders.length === 0 ? (
                <div className="rounded-2xl border border-[#e9eaf0] bg-white p-8 text-center text-sm text-[#89899b]">Loading your orders...</div>
              ) : orders.length === 0 ? (
                <div className="rounded-2xl border border-[#e9eaf0] bg-white p-10 text-center">
                  <div className="mb-3 text-4xl">🛍️</div>
                  <h3 className="font-semibold text-[#39354c]">No orders yet</h3>
                  <p className="mt-2 text-sm text-[#89899b]">Your placed orders will appear here.</p>
                  <button type="button" onClick={() => setActiveView("chat")} className="mt-5 rounded-xl bg-[#6c4cf1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5636d9]">Explore food</button>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <article key={order.id} className="rounded-2xl border border-[#e9eaf0] bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-[#9999a8]">Order ID</p>
                          <p className="mt-1 break-all text-xs font-semibold text-[#39354c]">{order.id}</p>
                          <p className="mt-2 text-xs text-[#89899b]">{new Date(order.createdAt).toLocaleString()}</p>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${order.status === "PLACED" || order.status === "ACCEPTED" ? "bg-purple-50 text-purple-700" : order.status === "DELIVERED" ? "bg-green-50 text-green-700" : order.status === "CANCELLED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>{order.status.replaceAll("_", " ")}</span>
                      </div>
                      <div className="mt-4 space-y-2 border-t border-[#eeeeF3] pt-3">
                        {order.items?.map((item) => (
                          <div key={item.id} className="flex justify-between gap-3 text-sm">
                            <span className="text-[#49465b]">{item.dishName} × {item.quantity}</span>
                            <span className="shrink-0 font-medium text-[#39354c]">₹{item.unitPrice * item.quantity}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eeeeF3] pt-3">
                        <p className="text-sm font-bold text-[#39354c]">Total: ₹{order.total}</p>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)} className="rounded-lg border border-[#e5e3ee] px-3 py-2 text-xs font-semibold text-[#6848e9] hover:bg-[#f7f5ff]">{expandedOrderId === order.id ? "Hide details" : "Details"}</button>
                          {(order.status === "PLACED" || order.status === "ACCEPTED") && (
                            <button type="button" onClick={() => cancelOrder(order.id)} disabled={cancellingOrderId === order.id} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">{cancellingOrderId === order.id ? "Cancelling..." : "Cancel order"}</button>
                          )}
                        </div>
                      </div>
                      {expandedOrderId === order.id && (
                        <div className="mt-3 rounded-xl bg-[#faf9ff] p-3 text-xs text-[#625b78]">
                          <p><strong>Order status:</strong> {order.status.replaceAll("_", " ")}</p>
                          <p className="mt-1"><strong>Delivery address:</strong> {order.deliveryAddress || "Not provided"}</p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-[28px] bg-[#eee9ff] text-4xl">
                🥬
              </div>
              <p className="mb-3 text-sm font-semibold text-[#795be8]">
                HELLO, FOOD LOVER!
              </p>
              <h2 className="text-center text-3xl font-bold tracking-tight text-[#27243b] md:text-4xl">
                What are you craving
                <span className="text-[#795be8]"> today?</span>
              </h2>
              <p className="mt-4 max-w-md text-center text-sm leading-6 text-[#89899b]">
                Tell Twiggy Genie what you feel like eating. I'll help you
                explore delicious possibilities.
              </p>

              <div className="mt-10 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion.title}
                    onClick={() => sendMessage(suggestion.prompt)}
                    disabled={busy}
                    className="group rounded-2xl border border-[#e9eaf0] bg-white p-4 text-left transition hover:border-[#cfc2ff] hover:bg-[#fbfaff]"
                  >
                    <span className="text-2xl">{suggestion.emoji}</span>
                    <p className="mt-3 text-sm font-semibold text-[#39354c] group-hover:text-[#6848e9]">
                      {suggestion.title}
                    </p>
                    <p className="mt-1 text-xs text-[#9696a5]">
                      {suggestion.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eee9ff]">
                      🥬
                    </div>
                  )}

                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                      message.role === "user"
                        ? "rounded-br-sm bg-[#6c4cf1] text-white"
                        : "rounded-bl-sm border border-[#e9eaf0] bg-white text-[#49465b]"
                    }`}
                  >
                    <div className="whitespace-pre-wrap break-words">
                      {message.content}
                    </div>

                    {message.toolCalls && message.toolCalls.length > 0 && (
                      <details className="mt-4 rounded-xl border border-[#e9e5f5] bg-[#faf9ff] p-3 text-xs text-[#625b78]">
                        <summary className="cursor-pointer font-semibold text-[#6848e9]">
                          ⚙️ Tool activity ({message.toolCalls.length})
                        </summary>
                        <div className="mt-3 space-y-3">
                          {message.toolCalls.map((tool, index) => (
                            <div
                              key={`${tool.name}-${index}`}
                              className="border-t border-[#ece8f7] pt-2"
                            >
                              <p className="font-semibold">{tool.name}</p>
                              <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words text-[11px]">
                                {tool.result}
                              </pre>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                    {message.pendingOrder && (
                      <div className="mt-4 rounded-xl border border-[#ded6ff] bg-[#faf9ff] p-4 text-[#39354c]">
                        <p className="font-bold text-[#4c37a8]">
                          Order preview
                        </p>
                        <div className="mt-3 space-y-2">
                          {message.pendingOrder.items.map((item) => (
                            <div
                              key={item.dishId}
                              className="flex justify-between gap-3 text-xs"
                            >
                              <span>
                                {item.name} × {item.quantity}
                              </span>
                              <span className="shrink-0">
                                ₹{item.subtotal}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 flex justify-between border-t border-[#e5e0f5] pt-3 text-sm font-bold">
                          <span>Total</span>
                          <span>₹{message.pendingOrder.total}</span>
                        </div>

                        {message.pendingOrder.requiresAdditionalConfirmation && (
                          <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#8a4b18]">
                            <input
                              type="checkbox"
                              checked={highValueConfirmed}
                              onChange={(event) =>
                                setHighValueConfirmed(event.target.checked)
                              }
                              className="mt-1"
                            />
                            I explicitly confirm this order amount above ₹2,000.
                          </label>
                        )}

                        <button
                          onClick={() => confirmOrder(message.pendingOrder!)}
                          disabled={
                            placingOrder ||
                            (message.pendingOrder.requiresAdditionalConfirmation &&
                              !highValueConfirmed)
                          }
                          className="mt-4 w-full rounded-xl bg-[#6c4cf1] px-4 py-3 text-xs font-semibold text-white hover:bg-[#5636d9] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {placingOrder ? "Placing order..." : "Confirm and place order"}
                        </button>
                        <p className="mt-2 text-[10px] leading-4 text-[#9990ae]">
                          This confirmation expires after a short time. Review
                          your items and total before proceeding.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {busy && (
                <div className="flex items-center gap-3 text-sm text-[#89899b]">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eee9ff]">
                    🥬
                  </span>
                  Twiggy Genie is thinking...
                </div>
              )}
            </div>
          )}
        </div>

        {activeView === "chat" && <div className="shrink-0 bg-[#f8f9fc] px-4 pb-5 pt-2 md:px-10">
          <div className="mx-auto max-w-3xl">
            {notice && (
              <div className="mb-3 rounded-xl border border-[#e9d8bd] bg-[#fff9ef] px-4 py-2 text-xs text-[#8a4b18]">
                {notice}
              </div>
            )}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                sendMessage();
              }}
              className="flex items-end gap-3 rounded-2xl border border-[#e5e3ee] bg-white p-3 shadow-sm transition focus-within:border-[#a995ff] focus-within:shadow-md"
            >
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask Twiggy Genie anything about food..."
                rows={1}
                className="max-h-32 min-h-[42px] flex-1 resize-none bg-transparent px-2 py-3 text-sm text-[#39354c] outline-none placeholder:text-[#aaa9b6]"
              />

              <button
                type="submit"
                disabled={!input.trim() || busy}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#6c4cf1] text-xl text-white transition hover:bg-[#5636d9] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                ↑
              </button>
            </form>

            <p className="mt-3 text-center text-[11px] text-[#a1a0ae]">
              Twiggy Genie can make mistakes. Check your order before confirming.
            </p>
          </div>
        </div>}
      </section>

      {cartOpen && (
        <aside className="hidden w-[300px] shrink-0 flex-col border-l border-[#e9eaf0] bg-white p-5 lg:flex">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#29263e]">
              Your cart
            </h2>
            <span className="rounded-full bg-[#f2efff] px-3 py-1 text-xs font-semibold text-[#6c4cf1]">
              {itemCount} items
            </span>
          </div>

          {cart.items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[#f6f4ff] text-4xl">
                🛒
              </div>
              <h3 className="text-sm font-semibold text-[#39354c]">
                Your cart is empty
              </h3>
              <p className="mt-2 max-w-[210px] text-xs leading-5 text-[#9998a8]">
                Explore restaurants and add your favourite dishes to get started.
              </p>
            </div>
          ) : (
            <div className="chat-scrollbar mt-5 flex-1 space-y-4 overflow-y-auto">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="border-b border-[#eeeeF3] pb-4"
                >
                  <p className="text-sm font-semibold text-[#39354c]">
                    {item.dish?.name || item.dishId}
                  </p>
                  <p className="mt-1 text-xs text-[#9998a8]">
                    {item.dish?.restaurant?.name || "Restaurant"} · Qty {item.quantity}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-[#6848e9]">
                    ₹{item.unitPrice * item.quantity}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-[#eeeeF3] pt-4">
            <div className="mb-4 flex justify-between text-sm">
              <span className="text-[#888798]">Subtotal</span>
              <span className="font-semibold text-[#39354c]">
                ₹{cart.total}
              </span>
            </div>
            <button
              onClick={() => sendMessage("Preview my order and show me the final total.")}
              disabled={cart.items.length === 0 || busy}
              className="w-full rounded-xl bg-[#6c4cf1] px-4 py-3 text-sm font-semibold text-white hover:bg-[#5636d9] disabled:cursor-not-allowed disabled:bg-[#e8e5f1] disabled:text-[#a19caf]"
            >
              Preview my order
            </button>
          </div>
        </aside>
      )}
    </main>
  );
}

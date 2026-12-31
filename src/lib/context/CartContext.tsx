"use client";

import { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from "react";
import { useLivePrices } from "@/hooks/useLivePrices";
import { linesToPay } from "@/lib/bundles";
import { COURSES, isCourseProduct, isLevel2 } from "@/lib/coursePricing";
import { getCoursePrice } from "@/lib/livePrices";
import { normalizeHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

export type CartItem = {
  id: string;
  name: string;
  slug: string;
  priceEUR: number;
  image: string;
  quantity: number;
};

interface CartContextType {
  /** What is paid: Level 1 is not in it when it comes as a gift. */
  items: CartItem[];
  /** Everything that was put into the cart. A code or loves can take the place of a gift. */
  plainItems: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (isOpen: boolean) => void;
  cartTotal: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [savedItems, setItems] = useState<CartItem[]>([]);
  const { prices, now } = useLivePrices();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    const savedCart = localStorage.getItem("justprem_cart");
    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart) as CartItem[];
        setItems(
          Array.isArray(parsed)
            ? parsed.map((item) => ({
                ...item,
                image: normalizeHarmoniumImageUrl(item.image),
              }))
            : [],
        );
      } catch (e) {
        console.error("Failed to parse cart", e);
      }
    }
    setIsMounted(true);
  }, []);

  // A saved cart may be older than the last change of price: it always shows today's.
  const plainItems = useMemo(
    () =>
      savedItems.map((item) =>
        isCourseProduct(item.id)
          ? { ...item, name: COURSES[item.id].orderName, priceEUR: getCoursePrice(item.id, prices, now).priceEUR, quantity: 1 }
          : { ...item, priceEUR: prices.harmoniums[item.id] ?? item.priceEUR },
      ),
    [savedItems, prices, now],
  );
  const items = useMemo(() => linesToPay(plainItems, false), [plainItems]);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("justprem_cart", JSON.stringify(plainItems));
    }
  }, [plainItems, isMounted]);

  const addItem = useCallback((newItem: Omit<CartItem, "quantity">) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === newItem.id);
      if (existing) {
        if (isCourseProduct(existing.id)) return prev;
        return prev.map((i) =>
          i.id === newItem.id ? { ...i, name: newItem.name, quantity: i.quantity + 1 } : i
        );
      }
      // One of the two options of Level 2 takes the place of the other.
      const others = isLevel2(newItem.id) ? prev.filter((i) => !isLevel2(i.id)) : prev;
      return [...others, { ...newItem, quantity: 1 }];
    });
    setIsCartOpen(true);
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    if (quantity < 1) return removeItem(id);
    if (isCourseProduct(id)) return;
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, quantity } : i))
    );
  }, [removeItem]);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const cartTotal = items.reduce((total, item) => total + item.priceEUR * item.quantity, 0);
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        plainItems,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        cartTotal,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

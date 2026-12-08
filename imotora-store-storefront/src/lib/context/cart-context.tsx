"use client"

import React, { createContext, useCallback, useContext, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import { addToCart, deleteLineItem, updateLineItem } from "@lib/data/cart"

type CartLineMatch = {
  lineId: string
  quantity: number
  variantId?: string
}

type CartContextValue = {
  cart: HttpTypes.StoreCart | null
  getLineItem: (variantId?: string, productId?: string) => CartLineMatch | null
  addItem: (args: {
    variantId: string
    quantity?: number
    countryCode: string
    metadata?: Record<string, unknown>
  }) => Promise<HttpTypes.StoreCart | null>
  updateItemQuantity: (lineId: string, quantity: number) => Promise<void>
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({
  initialCart,
  children,
}: {
  initialCart: HttpTypes.StoreCart | null
  children: React.ReactNode
}) {
  const router = useRouter()
  const [cart, setCart] = useState<HttpTypes.StoreCart | null>(initialCart)

  useEffect(() => {
    setCart(initialCart)
  }, [initialCart])

  const getLineItem = useCallback(
    (variantId?: string, productId?: string): CartLineMatch | null => {
      const items = cart?.items || []
      if (!items.length) return null

      if (variantId) {
        const exact = items.find((i) => i.variant_id === variantId)
        if (exact) {
          return {
            lineId: exact.id,
            quantity: exact.quantity,
            variantId: exact.variant_id,
          }
        }
      }

      if (productId) {
        const byProd = items.filter(
          (i) => i.product_id === productId || i.variant?.product_id === productId
        )
        if (byProd.length > 0) {
          const totalQty = byProd.reduce((sum, i) => sum + (i.quantity || 0), 0)
          return {
            lineId: byProd[0].id,
            quantity: totalQty,
            variantId: byProd[0].variant_id,
          }
        }
      }

      return null
    },
    [cart]
  )

  const addItem = useCallback(
    async ({
      variantId,
      quantity = 1,
      countryCode,
      metadata,
    }: {
      variantId: string
      quantity?: number
      countryCode: string
      metadata?: Record<string, unknown>
    }) => {
      const nextCart = await addToCart({
        variantId,
        quantity,
        countryCode,
        metadata,
      })
      if (nextCart) {
        setCart(nextCart)
      }
      router.refresh()
      return nextCart
    },
    [router]
  )

  const updateItemQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      if (quantity <= 0) {
        const nextCart = await deleteLineItem(lineId)
        setCart(nextCart)
      } else {
        const nextCart = await updateLineItem({ lineId, quantity })
        if (nextCart) {
          setCart(nextCart)
        }
      }
      router.refresh()
    },
    [router]
  )

  return (
    <CartContext.Provider value={{ cart, getLineItem, addItem, updateItemQuantity }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) {
    return {
      cart: null,
      getLineItem: () => null,
      addItem: async () => null,
      updateItemQuantity: async () => {},
    }
  }
  return ctx
}

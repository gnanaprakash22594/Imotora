import { Dialog, Transition } from "@headlessui/react"
import { Button, clx } from "@medusajs/ui"
import React, { Fragment, useMemo } from "react"

import useToggleState from "@lib/hooks/use-toggle-state"
import ChevronDown from "@modules/common/icons/chevron-down"
import X from "@modules/common/icons/x"

import { getProductPrice } from "@lib/util/get-product-price"
import OptionSelect from "./option-select"
import { HttpTypes } from "@medusajs/types"
import { isSimpleProduct } from "@lib/util/product"

type MobileActionsProps = {
  product: HttpTypes.StoreProduct
  variant?: HttpTypes.StoreProductVariant
  options: Record<string, string | undefined>
  updateOptions: (title: string, value: string) => void
  inStock?: boolean
  handleAddToCart: () => void
  handleBuyNow?: () => void
  inCartQty?: number
  handleUpdateQty?: (nextQty: number) => void
  isAdding?: boolean
  isBuyingNow?: boolean
  show: boolean
  optionsDisabled: boolean
}

const MobileActions: React.FC<MobileActionsProps> = ({
  product,
  variant,
  options,
  updateOptions,
  inStock,
  handleAddToCart,
  handleBuyNow,
  inCartQty = 0,
  handleUpdateQty,
  isAdding,
  isBuyingNow,
  show,
  optionsDisabled,
}) => {
  const { state, open, close } = useToggleState()

  const price = getProductPrice({
    product: product,
    variantId: variant?.id,
  })

  const selectedPrice = useMemo(() => {
    if (!price) {
      return null
    }
    const { variantPrice, cheapestPrice } = price

    return variantPrice || cheapestPrice || null
  }, [price])

  const isSimple = isSimpleProduct(product)

  return (
    <>
      <div
        className={clx("lg:hidden inset-x-0 bottom-0 fixed z-50", {
          "pointer-events-none": !show,
        })}
      >
        <Transition
          as={Fragment}
          show={show}
          enter="ease-in-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-300"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div
            className="bg-white/95 backdrop-blur-md flex flex-col gap-y-2.5 justify-center items-center p-3.5 h-full w-full border-t border-zinc-200 shadow-[0_-6px_20px_rgba(0,0,0,0.08)]"
            data-testid="mobile-actions"
          >
            <div className="flex items-center justify-between gap-x-3 w-full">
              <span
                data-testid="mobile-title"
                className="text-sm font-bold text-zinc-900 truncate"
              >
                {product.title}
              </span>
              {selectedPrice ? (
                <div className="flex items-baseline gap-x-1.5 text-zinc-900 shrink-0">
                  {selectedPrice.price_type === "sale" && (
                    <span className="line-through text-xs text-zinc-400">
                      {selectedPrice.original_price}
                    </span>
                  )}
                  <span
                    className={clx("text-sm font-extrabold", {
                      "text-[var(--imotora-red)]":
                        selectedPrice.price_type === "sale",
                    })}
                  >
                    {selectedPrice.calculated_price}
                  </span>
                </div>
              ) : null}
            </div>
            <div className="grid grid-cols-2 w-full gap-x-2">
              {inCartQty > 0 && handleUpdateQty ? (
                <div className="flex items-center justify-between rounded-md bg-emerald-600 text-white h-10 overflow-hidden shadow-sm">
                  <button
                    type="button"
                    onClick={() => handleUpdateQty(inCartQty - 1)}
                    disabled={isAdding}
                    aria-label="Decrease quantity"
                    className="w-10 h-full flex items-center justify-center font-black text-base hover:bg-emerald-700"
                  >
                    −
                  </button>
                  <span className="text-xs font-extrabold">
                    {isAdding ? "…" : `${inCartQty} in Cart`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleUpdateQty(inCartQty + 1)}
                    disabled={isAdding}
                    aria-label="Increase quantity"
                    className="w-10 h-full flex items-center justify-center font-black text-base hover:bg-emerald-700"
                  >
                    +
                  </button>
                </div>
              ) : (
                <Button
                  onClick={handleAddToCart}
                  disabled={!inStock || !variant}
                  className="w-full h-10 text-xs font-bold !bg-[var(--imotora-red)] hover:!bg-[var(--imotora-red-hover)] !text-white !border-0"
                  isLoading={isAdding}
                  data-testid="mobile-cart-button"
                >
                  {!variant
                    ? "Select variant"
                    : !inStock
                    ? "Out of stock"
                    : "Add to Cart"}
                </Button>
              )}

              {handleBuyNow ? (
                <Button
                  onClick={handleBuyNow}
                  disabled={!inStock || !variant || isBuyingNow}
                  className="w-full h-10 text-xs font-bold !bg-[#0D0D10] hover:!bg-black !text-white !border-0"
                  isLoading={isBuyingNow}
                  data-testid="mobile-buy-now-button"
                >
                  Buy Now →
                </Button>
              ) : !isSimple ? (
                <Button
                  onClick={open}
                  variant="secondary"
                  className="w-full h-10 text-xs font-semibold"
                  data-testid="mobile-actions-button"
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span className="truncate">
                      {variant
                        ? Object.values(options).join(" / ")
                        : "Select Options"}
                    </span>
                    <ChevronDown />
                  </div>
                </Button>
              ) : null}
            </div>
          </div>
        </Transition>
      </div>
      <Transition appear show={state} as={Fragment}>
        <Dialog as="div" className="relative z-[75]" onClose={close}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-gray-700 bg-opacity-75 backdrop-blur-sm" />
          </Transition.Child>

          <div className="fixed bottom-0 inset-x-0">
            <div className="flex min-h-full h-full items-center justify-center text-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0"
                enterTo="opacity-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                <Dialog.Panel
                  className="w-full h-full transform overflow-hidden text-left flex flex-col gap-y-3"
                  data-testid="mobile-actions-modal"
                >
                  <div className="w-full flex justify-end pr-6">
                    <button
                      onClick={close}
                      className="bg-white w-12 h-12 rounded-full text-ui-fg-base flex justify-center items-center"
                      data-testid="close-modal-button"
                    >
                      <X />
                    </button>
                  </div>
                  <div className="bg-white px-6 py-12">
                    {(product.variants?.length ?? 0) > 1 && (
                      <div className="flex flex-col gap-y-6">
                        {(product.options || []).map((option) => {
                          return (
                            <div key={option.id}>
                              <OptionSelect
                                option={option}
                                current={options[option.id]}
                                updateOption={updateOptions}
                                title={option.title ?? ""}
                                disabled={optionsDisabled}
                              />
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  )
}

export default MobileActions

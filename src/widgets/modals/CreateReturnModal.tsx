// Модалка не используется, правка

import { useGetProductsQuery } from '@/features/products/api/products.api'
import { Modal } from './Modal'
import { useGetCustomersQuery } from '@/features/customers/api/customers.api'
import { useMemo, useState, useRef, useEffect } from 'react'
import { Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { useCreateReturnMutation } from '@/features/returns/api/returns.api'

type TSaleItemForm = {
  product_id: number
  product_name: string
  product_code: string | null
  quantity: number
  unit_price: number
}
const emptyItem: TSaleItemForm = {
  product_id: 0,
  product_name: '',
  product_code: null,
  quantity: 1,
  unit_price: 0,
}

export const CreateReturnModal = ({
  open,
  onClose,
  onSuccess,
  initialCustomerId,
  initialStoreId,
}: {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  initialCustomerId?: number
  initialStoreId?: number
}) => {
  const { data: products = [] } = useGetProductsQuery()
  const { data: customers = [] } = useGetCustomersQuery()
  const [createReturn, { isLoading }] = useCreateReturnMutation()
  const [customerId, setCustomerId] = useState(initialCustomerId ? String(initialCustomerId) : '')
  const [storeId, setStoreId] = useState(initialStoreId ? String(initialStoreId) : '')
  const [items, setItems] = useState<TSaleItemForm[]>([emptyItem])
  const [debugError, setDebugError] = useState<string | null>(null)

  const refs = useRef<
    {
      productInputRef: React.MutableRefObject<HTMLInputElement | null>
      productDropdownRef: React.MutableRefObject<HTMLDivElement | null>
      quantityRef: React.MutableRefObject<HTMLInputElement | null>
      priceRef: React.MutableRefObject<HTMLInputElement | null>
    }[]
  >([])

  useEffect(() => {
    if (refs.current.length < items.length) {
      for (let i = refs.current.length; i < items.length; i++) {
        refs.current[i] = {
          productInputRef: { current: null },
          productDropdownRef: { current: null },
          quantityRef: { current: null },
          priceRef: { current: null },
        }
      }
    } else if (refs.current.length > items.length) {
      refs.current = refs.current.slice(0, items.length)
    }
  }, [items])

  const updateItem = (i: number, patch: Partial<TSaleItemForm>) =>
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)))

  const addItem = () => setItems((p) => [...p, emptyItem])
  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i))

  const getFilteredProducts = (searchTerm: string) => {
    if (!searchTerm) return products
    const lowerSearchTerm = searchTerm.toLowerCase()
    return products.filter((p) =>
      p.name.toLowerCase().includes(lowerSearchTerm) ||
      (p.product_code != null && p.product_code.toLowerCase().includes(lowerSearchTerm))
    )
  }

  const handleProductSelect = (productId: number, rowIndex: number) => {
    const p = products.find((x) => x.id === productId)
    updateItem(rowIndex, {
      product_id: productId,
      product_name: p?.name || '',
      product_code: p?.product_code || null,
      unit_price: p ? Number(p.selling_price) : 0,
    })
    setTimeout(() => refs.current[rowIndex]?.quantityRef.current?.focus(), 0)
  }

  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, field: 'product' | 'quantity' | 'price') => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (field === 'product') refs.current[rowIndex]?.quantityRef.current?.focus()
      else if (field === 'quantity') refs.current[rowIndex]?.priceRef.current?.focus()
      else if (field === 'price') {
        if (rowIndex < items.length - 1) refs.current[rowIndex + 1]?.productInputRef.current?.focus()
        else {
          addItem()
          setTimeout(() => refs.current[rowIndex + 1]?.productInputRef.current?.focus(), 0)
        }
      }
    }
  }
  const disabled = items.some((i) => !i.product_id || i.quantity <= 0 || i.unit_price <= 0) || isLoading
  const total = useMemo(
    () => items.reduce((sum, i) => sum + (i.quantity || 0) * (i.unit_price || 0), 0),
    [items]
  )
  const onSubmit = async () => {
    if (disabled) return

    if (!customerId) {
      alert('Выберите клиента')
      return
    }

    if (!storeId) {
      alert('Не указан магазин')
      return
    }

    const payload = {
      customer_id: Number(customerId),
      store_id: Number(storeId),
      items: items.map((i) => ({
        product_id: i.product_id,
        quantity: i.quantity,
        unit_price: i.unit_price,
      })),
    }

    setDebugError(null)
    try {
      await createReturn(payload).unwrap()
      setDebugError(null)
      setCustomerId('')
      setStoreId('')
      setItems([emptyItem])
      onSuccess?.()
    } catch (error) {
      let errorMsg = 'Ошибка при создании возврата'
      let errorDetails = ''
      if (typeof error === 'object' && error !== null) {
        errorDetails = JSON.stringify(error, null, 2)
        errorMsg += `\n\nОшибка:\n${errorDetails}`
      }
      setDebugError(errorDetails)
      alert(errorMsg)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Новый возврат" size="4xl">
      {debugError && (
        <div className="bg-red-50 border border-red-300 rounded-lg p-4 mb-4">
          <p className="text-sm font-semibold text-red-800 mb-2">Ошибка:</p>
          <pre className="text-xs text-red-700 overflow-auto max-h-40 whitespace-pre-wrap break-words">
            {debugError}
          </pre>
        </div>
      )}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Клиент</label>
            {initialCustomerId ? (
              <input
                value={
                  customers.find((c) => c.id === Number(customerId))?.full_name || `#${customerId}`
                }
                disabled
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-slate-100"
              />
            ) : (
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Демо-клиент</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Магазин</label>
            <input
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              placeholder="ID магазина"
              className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-sm ${initialStoreId ? 'bg-slate-100' : ''}`}
              disabled={!!initialStoreId}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-12 gap-4 bg-gray-100 border p-3 rounded-lg font-semibold text-sm hidden lg:grid">
            <div className="col-span-3">Товар</div>
            <div className="col-span-2">Артикул</div>
            <div className="col-span-2">Количество</div>
            <div className="col-span-2">Цена за единицу</div>
            <div className="col-span-1">Сумма</div>
            <div className="col-span-2">Действия</div>
          </div>

          {items.map((item, i) => {
            const filteredProducts = getFilteredProducts(item.product_name)
            return (
              <div key={i} className="grid grid-cols-12 gap-4 bg-white border p-3 rounded-xl relative">
                <div className="col-span-12 lg:col-span-3 relative">
                  <label className="text-xs text-gray-500 lg:hidden">Товар</label>
                  <input
                    ref={refs.current[i]?.productInputRef}
                    type="text"
                    value={item.product_name || ''}
                    onChange={(e) => updateItem(i, { product_name: e.target.value, product_id: 0, product_code: null })}
                    onKeyDown={(e) => handleKeyDown(e, i, 'product')}
                    placeholder="Поиск товара..."
                    className="w-full border rounded-lg px-3 py-2.5"
                  />

                  {!item.product_id && item.product_name && filteredProducts.length > 0 && (
                    <div ref={refs.current[i]?.productDropdownRef} className="absolute z-10 w-full bg-white border rounded-lg shadow-lg mt-1 max-h-60 overflow-y-auto">
                      {filteredProducts.map((p) => (
                        <div key={p.id} className="p-2 hover:bg-blue-100 cursor-pointer border-b last:border-b-0" onClick={() => handleProductSelect(p.id, i)}>
                          <div className="font-medium">{p.name}</div>
                          <div className="text-xs text-gray-500">Артикул: {p.product_code || '—'}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="col-span-6 lg:col-span-2">
                  <label className="text-xs text-gray-500 lg:hidden">Артикул</label>
                  <div className="w-full border rounded-lg px-3 py-2.5 bg-gray-50">{item.product_code || '—'}</div>
                </div>

                <div className="col-span-6 lg:col-span-2">
                  <label className="text-xs text-gray-500 lg:hidden">Количество</label>
                  <input
                    ref={refs.current[i]?.quantityRef}
                    type="text"
                    inputMode="numeric"
                    value={item.quantity === 0 ? '' : item.quantity}
                    onChange={(e) => {
                      const v = e.target.value.replace(/^0+/, '') || '0'
                      const n = Number(v)
                      if (!isNaN(n) && n >= 0) updateItem(i, { quantity: n })
                    }}
                    onKeyDown={(e) => handleKeyDown(e, i, 'quantity')}
                    className="w-full border rounded-lg px-3 py-2.5"
                  />
                </div>

                <div className="col-span-6 lg:col-span-2">
                  <label className="text-xs text-gray-500 lg:hidden">Цена за единицу</label>
                  <input
                    ref={refs.current[i]?.priceRef}
                    type="text"
                    inputMode="decimal"
                    value={item.unit_price === 0 ? '' : item.unit_price}
                    onChange={(e) => {
                      const v = e.target.value.replace(/^0+(?=\d)/, '')
                      const n = Number(v)
                      if (!isNaN(n) && n >= 0) updateItem(i, { unit_price: n })
                    }}
                    onKeyDown={(e) => handleKeyDown(e, i, 'price')}
                    onFocus={() => {
                      if (i === items.length - 1) addItem()
                    }}
                    className="w-full border rounded-lg px-3 py-2.5"
                  />
                </div>

                <div className="col-span-6 lg:col-span-1 flex items-end">
                  <div className="w-full text-center font-semibold py-2.5">{(item.quantity * item.unit_price).toLocaleString()}</div>
                </div>

                <div className="col-span-12 lg:col-span-2 flex items-end">
                  {items.length > 1 && (
                    <button onClick={() => removeItem(i)} className="w-full flex items-center justify-center gap-2 text-red-600 border border-red-600 rounded-lg py-2.5">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}

          <button type="button" onClick={addItem} className="inline-flex items-center gap-2 text-sm text-blue-600">
            <Plus size={16} /> Добавить товар
          </button>
        </div>

        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-slate-600">
            Итого: <span className="font-semibold">{total.toLocaleString()} с</span>
          </div>

          <button
            onClick={onSubmit}
            disabled={disabled}
            className="
              inline-flex items-center gap-2
              px-6 py-3 rounded-xl
              bg-blue-600 text-white text-sm font-medium
              hover:bg-blue-700
              disabled:bg-slate-200 disabled:text-slate-400
            "
          >
            <ShoppingCart size={18} />
            Оформить возврат
          </button>
        </div>
      </div>
    </Modal>
  )
}

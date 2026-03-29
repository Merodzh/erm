import { useState, useRef, useEffect } from 'react'
import { Trash2, PackagePlus } from 'lucide-react'
import { useCreateSaleMutation } from '../api/sales.api'
import { useGetProductsQuery } from '@/features/products/api/products.api'
import { useGetStoresQuery } from '@/features/stores/api/stores.api'
import { useGetCustomersQuery } from '@/features/customers/api/customers.api'
import { toast } from 'sonner'

interface TSaleItem {
  product_id: number
  product_name: string
  product_code: string
  quantity: number
  unit_price: number
}

const emptyItem: TSaleItem = {
  product_id: 0,
  product_name: '',
  product_code: '',
  quantity: 1,
  unit_price: 0,
}

export const CreateSaleForm = () => {
  const [customer_id, setCustomerId] = useState<number | undefined>(undefined)
  const [store_id, setStoreId] = useState<number>(0)
  const [payment_status, setPaymentStatus] = useState<'PAID' | 'DEBT'>('PAID')
  const [items, setItems] = useState<TSaleItem[]>([emptyItem])
  const [createSale, { isLoading }] = useCreateSaleMutation()
  const { data: products = [] } = useGetProductsQuery()
  const { data: stores = [] } = useGetStoresQuery()
  const { data: customers = [] } = useGetCustomersQuery()

  // Refs for keyboard navigation
  const customerRef = useRef<HTMLSelectElement>(null)
  const storeRef = useRef<HTMLSelectElement>(null)
  const refs = useRef<
    {
      productInputRef: React.MutableRefObject<HTMLInputElement | null>
      productDropdownRef: React.MutableRefObject<HTMLDivElement | null>
      quantityRef: React.MutableRefObject<HTMLInputElement | null>
      priceRef: React.MutableRefObject<HTMLInputElement | null>
      removeButtonRef: React.MutableRefObject<HTMLButtonElement | null>
    }[]
  >([])

  // Initialize refs array
  useEffect(() => {
    // Make sure refs array has the same length as items array
    if (refs.current.length < items.length) {
      // Add new refs for new items
      for (let i = refs.current.length; i < items.length; i++) {
        refs.current[i] = {
          productInputRef: { current: null },
          productDropdownRef: { current: null },
          quantityRef: { current: null },
          priceRef: { current: null },
          removeButtonRef: { current: null },
        }
      }
    } else if (refs.current.length > items.length) {
      // Trim refs array if items were removed
      refs.current = refs.current.slice(0, items.length)
    }
  }, [items])

  const updateItem = (index: number, patch: Partial<TSaleItem>) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item

        return {
          ...item,
          ...patch,
        }
      })
    )
  }

  const addItem = () => setItems((p) => [...p, emptyItem])

  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i))

  const isInvalid = items.some((i) => !i.product_id || i.quantity <= 0 || i.unit_price <= 0)

  const handleSubmit = async () => {
    if (isInvalid || !store_id) return

    try {
      await createSale({
        customer_id,
        store_id,
        payment_status,
        items: items.map((item) => {
          // Find the product to get its product_code
          const product = products.find(p => p.id === item.product_id);
          return {
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: item.unit_price,
            product_code: product?.product_code || '', // Include product_code in the submission
          }
        }),
      }).unwrap()

      toast.success('Продажа успешно создана')
      // Reset form
      setItems([emptyItem])
      setStoreId(0)
      setCustomerId(undefined)
    } catch (error) {
      toast.error('Ошибка при создании продажи')
      console.error(error)
    }
  }

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, fieldType: 'product' | 'quantity' | 'price') => {
    if (e.key === 'Tab') {
      // Allow default Tab behavior
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()

      if (fieldType === 'product') {
        // Move to quantity field in the same row
        refs.current[rowIndex]?.quantityRef.current?.focus()
      } else if (fieldType === 'quantity') {
        // Move to price field in the same row
        refs.current[rowIndex]?.priceRef.current?.focus()
      } else if (fieldType === 'price') {
        // Move to next row's product field or add a new row
        if (rowIndex < items.length - 1) {
          refs.current[rowIndex + 1]?.productInputRef.current?.focus()
        } else {
          // Add a new row and focus on the new row's product field
          setTimeout(() => {
            addItem()
            setTimeout(() => {
              if (refs.current[rowIndex + 1]) {
                refs.current[rowIndex + 1].productInputRef.current?.focus()
              }
            }, 0)
          }, 0)
        }
      }
    }
  }

  // Filter products based on input (search by name or code)
  const getFilteredProducts = (searchTerm: string) => {
    if (!searchTerm) return products
    const lowerSearchTerm = searchTerm.toLowerCase()
    return products.filter((p) => 
      p.name.toLowerCase().includes(lowerSearchTerm) || 
      (p.product_code != null && p.product_code.toLowerCase().includes(lowerSearchTerm))
    )
  }

  // Handle product selection
  const handleProductSelect = (productId: number, productName: string, rowIndex: number) => {
    // Find the selected product to get its sales price and product_code
    const selectedProduct = products.find(p => p.id === productId);
    
    // Set the selected product with auto-populated sales price and product_code
    updateItem(rowIndex, { 
      product_id: productId, 
      product_name: productName,
      product_code: selectedProduct?.product_code || '',
      unit_price: selectedProduct ? Number(selectedProduct.selling_price) : 0
    })
    setTimeout(() => {
      refs.current[rowIndex]?.quantityRef.current?.focus()
    }, 0)
  }

  return (
    <div className="bg-gray-50 border rounded-2xl p-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="text-sm font-medium">Клиент (необязательно)</label>
          <select
            ref={customerRef}
            value={customer_id || ''}
            onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : undefined)}
            className="w-full border rounded-lg px-3 py-2.5"
          >
            <option value="">Демо-клиент</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium">Магазин *</label>
          <select
            ref={storeRef}
            value={store_id}
            onChange={(e) => setStoreId(Number(e.target.value))}
            className="w-full border rounded-lg px-3 py-2.5"
            required
          >
            <option value={0}>Выберите магазин</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      
        <div>
          <label className="text-sm font-medium">Статус оплаты</label>
          <select
            value={payment_status}
            onChange={(e) => setPaymentStatus(e.target.value as 'PAID' | 'DEBT')}
            className="w-full border rounded-lg px-3 py-2.5"
          >
            <option value="PAID">Оплачено</option>
            <option value="DEBT">В долг</option>
          </select>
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
                  value={item.product_name}
                  onChange={(e) => updateItem(i, { product_name: e.target.value, product_id: 0, product_code: '' })}
                  onKeyDown={(e) => handleKeyDown(e, i, 'product')}
                  placeholder="Поиск товара..."
                  className="w-full border rounded-lg px-3 py-2.5"
                />

                {/* Dropdown for product suggestions */}
                {!item.product_id && item.product_name && filteredProducts.length > 0 && (
                  <div
                    ref={refs.current[i]?.productDropdownRef}
                    className="absolute z-10 w-full bg-white border border-gray-300 rounded-lg shadow-lg mt-1 max-h-60 overflow-y-auto"
                  >
                    {filteredProducts.map((product) => (
                      <div
                        key={product.id}
                        className="p-2 hover:bg-blue-100 cursor-pointer border-b last:border-b-0"
                        onClick={() => handleProductSelect(product.id, product.name, i)}
                      >
                        <div className="font-medium">{product.name}</div>
                        <div className="text-xs text-gray-500">Артикул: {product.product_code}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="col-span-6 lg:col-span-2">
                <label className="text-xs text-gray-500 lg:hidden">Артикул</label>
                <div className="w-full border rounded-lg px-3 py-2.5 bg-gray-50">
                  {item.product_code || '—'}
                </div>
              </div>

              <div className="col-span-6 lg:col-span-2">
                <label className="text-xs text-gray-500 lg:hidden">Количество</label>
                <input
                  ref={refs.current[i]?.quantityRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={item.quantity === 0 ? '' : item.quantity}
                  onChange={(e) => {
                    const value = e.target.value.replace(/^0+/, '') || '0';
                    const numValue = Number(value);
                    if (!isNaN(numValue) && numValue >= 0) {
                      updateItem(i, { quantity: numValue });
                    }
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
                  pattern="[0-9]*(.[0-9]+)?"
                  value={item.unit_price === 0 ? '' : item.unit_price}
                  onChange={(e) => {
                    const value = e.target.value.replace(/^0+(?=\d)/, '');
                    const numValue = Number(value);
                    if (!isNaN(numValue) && numValue >= 0) {
                      updateItem(i, { unit_price: numValue });
                    }
                  }}
                  onKeyDown={(e) => handleKeyDown(e, i, 'price')}
                  onFocus={() => {
                    // Add a new row when this input gets focus in the last row
                    if (i === items.length - 1) {
                      addItem();
                    }
                  }}
                  className="w-full border rounded-lg px-3 py-2.5"
                />
              </div>

              <div className="col-span-6 lg:col-span-1 flex items-end">
                <div className="w-full text-center font-semibold py-2.5">
                  {(item.quantity * item.unit_price).toLocaleString()}
                </div>
              </div>

              <div className="col-span-12 lg:col-span-2 flex items-end">
                {items.length > 1 && (
                  <button
                    ref={refs.current[i]?.removeButtonRef}
                    onClick={() => removeItem(i)}
                    className="w-full flex items-center justify-center gap-2 text-red-600 border border-red-600 rounded-lg py-2.5"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={isInvalid || isLoading || !store_id}
          onClick={handleSubmit}
          className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl disabled:bg-gray-400 ml-auto"
        >
          <PackagePlus size={16} /> Создать продажу
        </button>
      </div>
    </div>
  )
}

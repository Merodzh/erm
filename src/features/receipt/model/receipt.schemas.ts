import z from 'zod'

export const receiptGtoSchema = z.object({
  id: z.number(),
  warehouse_id: z.number(),
  warehouse_name: z.string(),
  supplier_id: z.number(),
  supplier_name: z.string(),
  created_by: z.number(),
  created_by_name: z.string(),
  created_at: z.string(),
  total_amount: z.string(),
  delivery_driver_id: z.number().nullable(),
  delivery_driver_name: z.string().nullable(),
})

export const oneReceiptGtoSchema = z.object({
  id: z.number(),
  warehouse_id: z.number(),
  warehouse_name: z.string(),
  supplier_id: z.number(),
  supplier_name: z.string(),
  created_by: z.number(),
  created_by_name: z.string(),
  created_at: z.string(),
  total_amount: z.string(),
  delivery_driver_id: z.number().nullable(),
  delivery_driver_name: z.string().nullable(),
  items: z.array(
    z.object({
      id: z.number(),
      product_id: z.number(),
      product_name: z.string(),
      product_code: z.string(),
      manufacturer: z.string().nullable(),
      image: z.string().nullable(),
      boxes_qty: z.number().nullable(),
      pieces_per_box: z.number().nullable(),
      loose_pieces: z.number().nullable(),
      total_pieces: z.number().nullable(),
      weight_kg: z.string().nullable(),
      volume_cbm: z.string().nullable(),
      amount: z.string().nullable(),
      purchase_cost: z.string().nullable(),
      selling_price: z.string().nullable(),
    })
  ),
})

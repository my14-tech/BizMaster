import { useCallback, useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Boxes,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { Product, ProductListData } from '../types/product'

const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter a product name').max(150),
  sku: z.string().trim().min(1, 'Enter an SKU').max(64),
  category: z.string().trim().min(2, 'Enter a category').max(100),
  description: z.string().max(1000).optional(),
  purchasePrice: z.number().finite().min(0, 'Purchase price cannot be negative'),
  sellingPrice: z.number().finite().min(0, 'Selling price cannot be negative'),
  quantity: z.number().int().min(0, 'Quantity cannot be negative'),
  unit: z.string().trim().min(1, 'Enter a unit').max(32),
  lowStockThreshold: z.number().int().min(0, 'Threshold cannot be negative'),
})

type ProductFormValues = z.infer<typeof productFormSchema>
type PageView = 'products' | 'inventory'

const initialProductValues: ProductFormValues = {
  name: '',
  sku: '',
  category: '',
  description: '',
  purchasePrice: 0,
  sellingPrice: 0,
  quantity: 0,
  unit: 'pcs',
  lowStockThreshold: 5,
}

export function ProductsPage({ view = 'products' }: { view?: PageView }) {
  const { activeBusiness } = useAuth()
  const { currency, formatCurrency } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const isInventoryView = view === 'inventory'
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [summary, setSummary] = useState({ totalProducts: 0, totalStock: 0, lowStockProducts: 0 })
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [formError, setFormError] = useState('')
  const [stockProduct, setStockProduct] = useState<Product | null>(null)
  const [stockType, setStockType] = useState<'STOCK_IN' | 'STOCK_OUT'>('STOCK_IN')
  const [stockQuantity, setStockQuantity] = useState('1')
  const [stockError, setStockError] = useState('')
  const [isAdjustingStock, setIsAdjustingStock] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initialProductValues,
  })

  const productsPath = businessId
    ? `/businesses/${encodeURIComponent(businessId)}/products`
    : null

  const loadProducts = useCallback(async (signal?: AbortSignal) => {
    if (!productsPath) {
      setProducts([])
      setCategories([])
      setSummary({ totalProducts: 0, totalStock: 0, lowStockProducts: 0 })
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError('')
    try {
      const response = await api.get<ApiEnvelope<ProductListData>>(productsPath, {
        params: {
          search: search.trim() || undefined,
          category: category || undefined,
        },
        signal,
      })
      setProducts(response.data.data.products)
      setCategories(response.data.data.categories)
      setSummary(response.data.data.summary)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) {
        setError(getApiErrorMessage(requestError, 'Unable to load products'))
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false)
      }
    }
  }, [category, productsPath, search])

  useEffect(() => {
    const controller = new AbortController()
    void loadProducts(controller.signal)
    return () => controller.abort()
  }, [loadProducts])

  const openCreateDialog = () => {
    setEditingProduct(null)
    setFormError('')
    reset(initialProductValues)
    setProductDialogOpen(true)
  }

  const openEditDialog = (product: Product) => {
    setEditingProduct(product)
    setFormError('')
    reset({
      name: product.name,
      sku: product.sku,
      category: product.category,
      description: product.description ?? '',
      purchasePrice: Number(product.purchasePrice),
      sellingPrice: Number(product.sellingPrice),
      quantity: product.quantity,
      unit: product.unit,
      lowStockThreshold: product.lowStockThreshold,
    })
    setProductDialogOpen(true)
  }

  const closeProductDialog = () => {
    setProductDialogOpen(false)
    setEditingProduct(null)
    setFormError('')
  }

  const submitProduct = handleSubmit(async (values) => {
    if (!productsPath) {
      setFormError('Select a business before managing its products')
      return
    }

    setFormError('')
    const details = {
      name: values.name.trim(),
      sku: values.sku.trim().toUpperCase(),
      category: values.category.trim(),
      description: values.description?.trim() || null,
      purchasePrice: values.purchasePrice,
      sellingPrice: values.sellingPrice,
      unit: values.unit.trim(),
      lowStockThreshold: values.lowStockThreshold,
    }

    try {
      if (editingProduct) {
        await api.patch<ApiEnvelope<Product>>(`${productsPath}/${editingProduct.id}`, details)
        setSuccess('Product updated successfully')
      } else {
        await api.post<ApiEnvelope<Product>>(productsPath, {
          ...details,
          quantity: values.quantity,
        })
        setSuccess('Product added successfully')
      }
      closeProductDialog()
      await loadProducts()
    } catch (requestError: unknown) {
      setFormError(getApiErrorMessage(requestError, 'Unable to save product'))
    }
  })

  const deleteProduct = async (product: Product) => {
    if (!productsPath || !window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      return
    }

    setError('')
    setSuccess('')
    try {
      await api.delete(`${productsPath}/${product.id}`)
      setSuccess('Product deleted successfully')
      await loadProducts()
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Unable to delete product'))
    }
  }

  const openStockDialog = (product: Product, type: 'STOCK_IN' | 'STOCK_OUT') => {
    setStockProduct(product)
    setStockType(type)
    setStockQuantity('1')
    setStockError('')
  }

  const submitStockAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!productsPath || !stockProduct) {
      return
    }

    const quantity = Number(stockQuantity)
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setStockError('Enter a whole quantity greater than zero')
      return
    }

    setIsAdjustingStock(true)
    setStockError('')
    try {
      await api.post<ApiEnvelope<Product>>(
        `${productsPath}/${stockProduct.id}/stock-adjustments`,
        { type: stockType, quantity },
      )
      setSuccess(stockType === 'STOCK_IN' ? 'Stock added successfully' : 'Stock removed successfully')
      setStockProduct(null)
      await loadProducts()
    } catch (requestError: unknown) {
      setStockError(getApiErrorMessage(requestError, 'Unable to update stock'))
    } finally {
      setIsAdjustingStock(false)
    }
  }

  const fieldError = (field: keyof ProductFormValues) => {
    const message = errors[field]?.message
    return typeof message === 'string'
      ? <span className="mt-1 block text-xs text-red-600">{message}</span>
      : null
  }

  const inputClass =
    'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="dashboard-eyebrow">{isInventoryView ? 'STOCK CONTROL' : 'CATALOGUE'}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {isInventoryView ? 'Inventory' : 'Products'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeBusiness?.name ?? 'Your business'} <span className="px-1 text-slate-300">/</span>
            {' '}{isInventoryView ? 'Stock levels and adjustments' : 'Product catalogue and pricing'}
          </p>
        </div>
        {!isInventoryView && (
          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            <Plus size={17} />
            Add product
          </button>
        )}
      </header>

      <div className="dashboard-overview mt-7" aria-label="Inventory summary">
        <div className="dashboard-overview__item">
          <div className="dashboard-overview__label"><Package size={16} /><span>Total products</span></div>
          <p className="dashboard-overview__value">{summary.totalProducts.toLocaleString('en-IN')}</p>
          <span className="dashboard-overview__note">In this business</span>
        </div>
        <div className="dashboard-overview__item">
          <div className="dashboard-overview__label"><Boxes size={16} /><span>Total stock</span></div>
          <p className="dashboard-overview__value">{summary.totalStock.toLocaleString('en-IN')}</p>
          <span className="dashboard-overview__note">Units across products</span>
        </div>
        <div className="dashboard-overview__item">
          <div className="dashboard-overview__label"><AlertTriangle size={16} /><span>Low stock</span></div>
          <p className="dashboard-overview__value">{summary.lowStockProducts.toLocaleString('en-IN')}</p>
          <span className="dashboard-overview__note">At or below threshold</span>
        </div>
      </div>

      {success && (
        <div role="status" className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success message">
            <X size={16} />
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}
      {!businessId && (
        <div role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Select an active business to view its products and inventory.
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label className="relative block flex-1">
          <Search className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by product name or SKU"
            aria-label="Search products by name or SKU"
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-blue-500"
          />
        </label>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
          className="min-w-48 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="">All categories</option>
          {categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <button
          type="button"
          onClick={() => void loadProducts()}
          disabled={isLoading || !businessId}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="dashboard-panel mt-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-[1050px] w-full border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Product</th>
                <th scope="col" className="px-4 py-3">Category</th>
                {!isInventoryView && <th scope="col" className="px-4 py-3">Description</th>}
                {!isInventoryView && <th scope="col" className="px-4 py-3 text-right">Purchase</th>}
                {!isInventoryView && <th scope="col" className="px-4 py-3 text-right">Selling</th>}
                <th scope="col" className="px-4 py-3 text-right">Available</th>
                <th scope="col" className="px-4 py-3">Unit</th>
                <th scope="col" className="px-4 py-3 text-right">Low-stock at</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={isInventoryView ? 6 : 9} className="px-4 py-14 text-center text-sm text-slate-500">
                    <span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" /> Loading products…</span>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={isInventoryView ? 6 : 9} className="px-4 py-14 text-center">
                    <p className="font-medium text-slate-700">{search || category ? 'No matching products' : 'No products yet'}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {search || category ? 'Adjust your search or category filter.' : 'Add a product to start managing your inventory.'}
                    </p>
                  </td>
                </tr>
              ) : products.map((product) => {
                const lowStock = product.quantity <= product.lowStockThreshold
                return (
                  <tr key={product.id} className="text-slate-700 hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{product.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">SKU {product.sku}</p>
                    </td>
                    <td className="px-4 py-3.5">{product.category}</td>
                    {!isInventoryView && (
                      <td className="max-w-52 truncate px-4 py-3.5 text-slate-500" title={product.description ?? ''}>
                        {product.description || '—'}
                      </td>
                    )}
                    {!isInventoryView && <td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(product.purchasePrice)}</td>}
                    {!isInventoryView && <td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(product.sellingPrice)}</td>}
                    <td className="px-4 py-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1.5 font-semibold tabular-nums">
                        {product.quantity.toLocaleString('en-IN')}
                        {lowStock && <span title="Low stock" aria-label="Low stock"><AlertTriangle size={14} className="text-amber-600" /></span>}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">{product.unit}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums">{product.lowStockThreshold}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openStockDialog(product, 'STOCK_IN')}
                          title="Stock in"
                          aria-label={`Add stock to ${product.name}`}
                          className="rounded-md p-2 text-emerald-700 hover:bg-emerald-50"
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openStockDialog(product, 'STOCK_OUT')}
                          title="Stock out"
                          aria-label={`Remove stock from ${product.name}`}
                          className="rounded-md p-2 text-amber-700 hover:bg-amber-50"
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDialog(product)}
                          title="Edit product"
                          aria-label={`Edit ${product.name}`}
                          className="rounded-md p-2 text-blue-700 hover:bg-blue-50"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(product)}
                          title="Delete product"
                          aria-label={`Delete ${product.name}`}
                          className="rounded-md p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {productDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-dialog-title"
            className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 id="product-dialog-title" className="font-semibold text-slate-900">
                  {editingProduct ? 'Edit product' : 'Add product'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">Product information and inventory threshold</p>
              </div>
              <button type="button" onClick={closeProductDialog} aria-label="Close dialog" className="rounded-md p-2 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </header>
            <form onSubmit={submitProduct} noValidate onChange={() => setFormError('')} className="space-y-4 p-5 sm:p-6">
              {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{formError}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Product name
                  <input {...register('name')} className={inputClass} aria-invalid={Boolean(errors.name)} />
                  {fieldError('name')}
                </label>
                <label className="text-sm font-medium text-slate-700">
                  SKU
                  <input {...register('sku')} className={inputClass} aria-invalid={Boolean(errors.sku)} />
                  {fieldError('sku')}
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Category
                  <input {...register('category')} className={inputClass} aria-invalid={Boolean(errors.category)} />
                  {fieldError('category')}
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Unit
                  <input {...register('unit')} className={inputClass} aria-invalid={Boolean(errors.unit)} />
                  {fieldError('unit')}
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Purchase price ({currency})
                  <input type="number" min="0" step="0.01" {...register('purchasePrice', { valueAsNumber: true })} className={inputClass} aria-invalid={Boolean(errors.purchasePrice)} />
                  {fieldError('purchasePrice')}
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Selling price ({currency})
                  <input type="number" min="0" step="0.01" {...register('sellingPrice', { valueAsNumber: true })} className={inputClass} aria-invalid={Boolean(errors.sellingPrice)} />
                  {fieldError('sellingPrice')}
                </label>
                {!editingProduct && (
                  <label className="text-sm font-medium text-slate-700">
                    Opening quantity
                    <input type="number" min="0" step="1" {...register('quantity', { valueAsNumber: true })} className={inputClass} aria-invalid={Boolean(errors.quantity)} />
                    {fieldError('quantity')}
                  </label>
                )}
                <label className="text-sm font-medium text-slate-700">
                  Low-stock threshold
                  <input type="number" min="0" step="1" {...register('lowStockThreshold', { valueAsNumber: true })} className={inputClass} aria-invalid={Boolean(errors.lowStockThreshold)} />
                  {fieldError('lowStockThreshold')}
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Description <span className="font-normal text-slate-400">(optional)</span>
                  <textarea rows={3} {...register('description')} className={inputClass} aria-invalid={Boolean(errors.description)} />
                  {fieldError('description')}
                </label>
              </div>
              <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={closeProductDialog} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
                  {isSubmitting ? 'Saving…' : editingProduct ? 'Save changes' : 'Add product'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {stockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="stock-dialog-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 id="stock-dialog-title" className="font-semibold text-slate-900">
                  {stockType === 'STOCK_IN' ? 'Stock in' : 'Stock out'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">{stockProduct.name} · Current: {stockProduct.quantity} {stockProduct.unit}</p>
              </div>
              <button type="button" onClick={() => setStockProduct(null)} aria-label="Close stock adjustment" className="rounded-md p-2 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </header>
            <form onSubmit={submitStockAdjustment} className="space-y-4 p-5">
              {stockError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{stockError}</p>}
              <label className="block text-sm font-medium text-slate-700">
                Adjustment type
                <select
                  value={stockType}
                  onChange={(event) => {
                    if (event.target.value === 'STOCK_IN' || event.target.value === 'STOCK_OUT') {
                      setStockType(event.target.value)
                    }
                  }}
                  className={inputClass}
                >
                  <option value="STOCK_IN">Stock in (add)</option>
                  <option value="STOCK_OUT">Stock out (remove)</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Quantity
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={stockQuantity}
                  onChange={(event) => setStockQuantity(event.target.value)}
                  className={inputClass}
                />
              </label>
              <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setStockProduct(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={isAdjustingStock} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
                  {isAdjustingStock ? 'Updating…' : 'Update stock'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

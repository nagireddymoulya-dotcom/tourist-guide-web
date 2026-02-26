"use client";

import { useState, useEffect } from "react";
import { useTheme } from "@/context/ThemeContext";
import Link from "next/link";
import Image from "next/image";
import SellerLayout from "../components/SellerLayout";

interface Product {
  id: number;
  name: string;
  thumbnail: string | null;
  sku: string;
  quantity: number;
  low_stock_threshold: number;
  price: number;
  sold_count: number;
  status: string;
}

interface InventoryLog {
  id: number;
  product_id: number;
  product_name: string;
  action: string;
  quantity_change: number;
  previous_quantity: number;
  new_quantity: number;
  reason: string;
  created_at: string;
}

export default function InventoryPage() {
  const { isDarkMode } = useTheme();
  const [products, setProducts] = useState<Product[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [adjustQuantity, setAdjustQuantity] = useState(0);
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustAction, setAdjustAction] = useState<"set" | "add" | "subtract">("set");
  
  // Filters
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  
  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchInventory();
    fetchLogs();
  }, [page, search, stockFilter]);

  const fetchInventory = async () => {
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        search: search,
        status: stockFilter === 'low' ? 'published' : 'all'
      });

      const response = await fetch(`http://localhost:5000/api/seller/products?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();
      if (data.success) {
        let filteredProducts = data.data;
        if (stockFilter === 'low') {
          filteredProducts = data.data.filter((p: Product) => 
            p.quantity <= p.low_stock_threshold && p.quantity > 0
          );
        } else if (stockFilter === 'out') {
          filteredProducts = data.data.filter((p: Product) => p.quantity === 0);
        }
        setProducts(filteredProducts);
        setTotalPages(data.pagination.pages);
      }
    } catch (error) {
      console.error('Error fetching inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLogs = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/seller/inventory/logs?limit=20', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();
      if (data.success) {
        setLogs(data.data);
      }
    } catch (error) {
      console.error('Error fetching logs:', error);
    }
  };

  const handleAdjustStock = async () => {
    if (!selectedProduct) return;

    try {
      const token = localStorage.getItem('token');
      let newQuantity = adjustQuantity;

      if (adjustAction === 'add') {
        newQuantity = selectedProduct.quantity + adjustQuantity;
      } else if (adjustAction === 'subtract') {
        newQuantity = Math.max(0, selectedProduct.quantity - adjustQuantity);
      }

      const response = await fetch(`http://localhost:5000/api/seller/products/${selectedProduct.id}/quantity`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          quantity: newQuantity,
          reason: adjustReason || `Manual ${adjustAction} adjustment`
        })
      });

      const data = await response.json();
      if (data.success) {
        fetchInventory();
        fetchLogs();
        setShowAdjustModal(false);
        setSelectedProduct(null);
        setAdjustQuantity(0);
        setAdjustReason("");
      }
    } catch (error) {
      console.error('Error adjusting stock:', error);
    }
  };

  const getStockStatus = (product: Product) => {
    if (product.quantity === 0) {
      return { label: 'Out of Stock', color: 'text-red-500', bg: 'bg-red-500/10' };
    }
    if (product.quantity <= product.low_stock_threshold) {
      return { label: 'Low Stock', color: 'text-yellow-500', bg: 'bg-yellow-500/10' };
    }
    return { label: 'In Stock', color: 'text-green-500', bg: 'bg-green-500/10' };
  };

  return (
    <SellerLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-light ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              Inventory Management
            </h1>
            <p className={`text-sm mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              Track and manage your stock levels
            </p>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <InventoryStatCard
            title="Total Products"
            value={products.length}
            icon="📦"
            isDarkMode={isDarkMode}
          />
          <InventoryStatCard
            title="In Stock"
            value={products.filter(p => p.quantity > p.low_stock_threshold).length}
            icon="✅"
            isDarkMode={isDarkMode}
          />
          <InventoryStatCard
            title="Low Stock"
            value={products.filter(p => p.quantity <= p.low_stock_threshold && p.quantity > 0).length}
            icon="⚠️"
            isDarkMode={isDarkMode}
          />
          <InventoryStatCard
            title="Out of Stock"
            value={products.filter(p => p.quantity === 0).length}
            icon="❌"
            isDarkMode={isDarkMode}
          />
        </div>

        {/* Filters */}
        <div className={`p-4 rounded-xl border ${
          isDarkMode ? 'bg-gray-800/50 border-gray-700' : 'bg-white border-gray-200'
        }`}>
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full px-4 py-2 rounded-lg text-sm border ${
                  isDarkMode
                    ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400'
                    : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-500'
                } outline-none focus:ring-1 focus:ring-emerald-500`}
              />
            </div>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className={`px-4 py-2 rounded-lg text-sm border ${
                isDarkMode
                  ? 'bg-gray-700 border-gray-600 text-white'
                  : 'bg-gray-50 border-gray-200 text-gray-900'
              } outline-none focus:ring-1 focus:ring-emerald-500`}
            >
              <option value="all">All Products</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </select>
          </div>
        </div>

        {/* Inventory Table */}
        <div className={`rounded-xl border overflow-hidden ${
          isDarkMode ? 'bg-gray-800/50 border-gray-700' : 'bg-white border-gray-200'
        }`}>
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
            </div>
          ) : (
            <table className="w-full">
              <thead className={isDarkMode ? 'bg-gray-700' : 'bg-gray-50'}>
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">Product</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">SKU</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">Current Stock</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">Low Stock Threshold</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">Sold</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.map((product) => {
                  const status = getStockStatus(product);
                  return (
                    <tr key={product.id} className={isDarkMode ? 'border-gray-700' : 'border-gray-200'}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {product.thumbnail ? (
                            <Image
                              src={`http://localhost:5000/${product.thumbnail}`}
                              alt={product.name}
                              width={40}
                              height={40}
                              className="rounded-lg object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className={`w-10 h-10 rounded-lg ${
                              isDarkMode ? 'bg-gray-700' : 'bg-gray-100'
                            } flex items-center justify-center`}>
                              <span className="text-lg">🖼️</span>
                            </div>
                          )}
                          <div>
                            <p className={`text-sm font-medium ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                              {product.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                          {product.sku || '—'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-lg font-medium ${
                          product.quantity === 0 
                            ? 'text-red-500' 
                            : product.quantity <= product.low_stock_threshold 
                            ? 'text-yellow-500' 
                            : isDarkMode ? 'text-white' : 'text-gray-900'
                        }`}>
                          {product.quantity}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                          {product.low_stock_threshold}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-xs px-2 py-1 rounded-full ${status.bg} ${status.color}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                          {product.sold_count || 0}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => {
                            setSelectedProduct(product);
                            setAdjustQuantity(product.quantity);
                            setShowAdjustModal(true);
                          }}
                          className={`p-1 rounded hover:bg-opacity-10 ${
                            isDarkMode ? 'hover:bg-white' : 'hover:bg-black'
                          }`}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Inventory Logs */}
        <div className={`p-6 rounded-xl border ${
          isDarkMode ? 'bg-gray-800/50 border-gray-700' : 'bg-white border-gray-200'
        }`}>
          <h3 className={`text-lg font-medium mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Recent Inventory Changes
          </h3>
          <div className="space-y-3">
            {logs.map((log) => (
              <div key={log.id} className={`p-3 rounded-lg ${
                isDarkMode ? 'bg-gray-700/50' : 'bg-gray-50'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                      {log.product_name}
                    </p>
                    <p className={`text-xs mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                      {log.action}: {log.quantity_change > 0 ? '+' : ''}{log.quantity_change} units
                      {log.reason && ` • ${log.reason}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                      {log.previous_quantity} → {log.new_quantity}
                    </p>
                    <p className={`text-xs mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                      {new Date(log.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Adjust Stock Modal */}
        {showAdjustModal && selectedProduct && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className={`max-w-md w-full mx-4 rounded-xl ${
              isDarkMode ? 'bg-gray-800' : 'bg-white'
            }`}>
              <div className="p-6 border-b flex items-center justify-between">
                <h3 className={`text-lg font-medium ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                  Adjust Stock - {selectedProduct.name}
                </h3>
                <button
                  onClick={() => setShowAdjustModal(false)}
                  className={`p-1 rounded ${
                    isDarkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <p className={`text-sm mb-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    Current Stock: <span className="font-medium text-white">{selectedProduct.quantity}</span>
                  </p>
                </div>

                <div>
                  <label className={`block text-sm mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    Action
                  </label>
                  <select
                    value={adjustAction}
                    onChange={(e) => setAdjustAction(e.target.value as any)}
                    className={`w-full px-4 py-2 rounded-lg border ${
                      isDarkMode
                        ? 'bg-gray-700 border-gray-600 text-white'
                        : 'bg-gray-50 border-gray-200 text-gray-900'
                    } outline-none focus:ring-1 focus:ring-emerald-500`}
                  >
                    <option value="set">Set to exact quantity</option>
                    <option value="add">Add quantity</option>
                    <option value="subtract">Subtract quantity</option>
                  </select>
                </div>

                <div>
                  <label className={`block text-sm mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={adjustQuantity}
                    onChange={(e) => setAdjustQuantity(parseInt(e.target.value) || 0)}
                    className={`w-full px-4 py-2 rounded-lg border ${
                      isDarkMode
                        ? 'bg-gray-700 border-gray-600 text-white'
                        : 'bg-gray-50 border-gray-200 text-gray-900'
                    } outline-none focus:ring-1 focus:ring-emerald-500`}
                  />
                </div>

                <div>
                  <label className={`block text-sm mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    Reason (optional)
                  </label>
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder="e.g., New shipment, damaged goods, etc."
                    className={`w-full px-4 py-2 rounded-lg border ${
                      isDarkMode
                        ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400'
                        : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-500'
                    } outline-none focus:ring-1 focus:ring-emerald-500`}
                  />
                </div>

                {adjustAction !== 'set' && (
                  <div className={`p-3 rounded-lg ${
                    isDarkMode ? 'bg-gray-700/50' : 'bg-gray-50'
                  }`}>
                    <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      New quantity will be:{' '}
                      <span className="font-medium">
                        {adjustAction === 'add' 
                          ? selectedProduct.quantity + adjustQuantity
                          : Math.max(0, selectedProduct.quantity - adjustQuantity)
                        }
                      </span>
                    </p>
                  </div>
                )}
              </div>

              <div className="p-6 border-t flex justify-end gap-3">
                <button
                  onClick={() => setShowAdjustModal(false)}
                  className={`px-4 py-2 rounded-lg text-sm ${
                    isDarkMode
                      ? 'bg-gray-700 text-white hover:bg-gray-600'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleAdjustStock}
                  className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm hover:bg-emerald-600"
                >
                  Update Stock
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </SellerLayout>
  );
}

// Inventory Stat Card Component
function InventoryStatCard({ title, value, icon, isDarkMode }: any) {
  return (
    <div className={`p-4 rounded-xl ${
      isDarkMode ? 'bg-gray-800/50' : 'bg-white'
    } border ${isDarkMode ? 'border-gray-700' : 'border-gray-200'}`}>
      <div className="flex items-center gap-3">
        <span className="text-2xl">{icon}</span>
        <div>
          <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{title}</p>
          <p className={`text-xl font-light mt-1 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}
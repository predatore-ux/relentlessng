import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { formatPrice } from '../lib/utils';
import { getColorHex, isLightColor } from '../lib/colors';
import { getProductCategories, getTotalAvailableVariants } from '../services/storeService';

interface ProductCardProps {
  key?: string;
  product: {
    id: string;
    name: string;
    price: number;
    images: string[];
    category: string;
    categories?: string[];
    stockStatus: string;
    colors?: string[];
    variantStock?: Record<string, number>;
  };
}

export default function ProductCard({ product }: ProductCardProps) {
  const variantTotal = getTotalAvailableVariants(product);
  const isOutOfStock = product.stockStatus === 'Out of Stock' || variantTotal === 0;
  const categories = getProductCategories(product);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="group relative border border-gray-100"
    >
      <Link to={`/product/${product.id}`} className="block overflow-hidden bg-brand-muted aspect-[3/4] relative">
        <img
          src={product.images?.[0]}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          referrerPolicy="no-referrer"
        />

        {/* Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 max-w-[85%]">
          {categories.slice(0, 2).map((cat) => (
            <span key={cat} className="bg-brand-ink text-white text-[9px] font-bold uppercase px-2 py-1">
              {cat}
            </span>
          ))}
          {categories.length > 2 && (
            <span className="bg-brand-ink/80 text-white text-[9px] font-bold uppercase px-2 py-1">
              +{categories.length - 2}
            </span>
          )}
          {isOutOfStock && (
            <span className="bg-red-600 text-white text-[9px] font-bold uppercase px-2 py-1">
              Sold Out
            </span>
          )}
        </div>
      </Link>

      <div className="p-4">
        <div className="flex justify-between items-start mb-1.5 gap-2">
          <h3 className="text-[14px] font-bold uppercase tracking-tight leading-tight">
            <Link to={`/product/${product.id}`}>{product.name}</Link>
          </h3>
          <p className="text-[14px] font-bold text-brand-gray shrink-0">{formatPrice(product.price)}</p>
        </div>

        {/* Available Colors preview */}
        {product.colors && product.colors.length > 0 && (
          <div className="flex items-center gap-1.5 my-2">
            <div className="flex -space-x-1 items-center">
              {product.colors.slice(0, 5).map((colorName) => {
                const hex = getColorHex(colorName);
                const light = isLightColor(hex);
                return (
                  <span
                    key={colorName}
                    title={colorName}
                    className={`w-3.5 h-3.5 rounded-full inline-block ${
                      light ? 'border border-gray-300' : 'border border-white ring-1 ring-black/10'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
            <span className="text-[10px] text-gray-500 font-medium tracking-tight">
              {product.colors.length} {product.colors.length === 1 ? 'colour' : 'colours'}
            </span>
          </div>
        )}

        <div className="flex justify-between items-center mt-2.5">
          <span className={`text-[10px] font-semibold uppercase ${isOutOfStock ? 'text-red-500' : 'text-green-600'}`}>
            {isOutOfStock ? 'Out of Stock' : variantTotal !== null ? `In Stock (${variantTotal})` : product.stockStatus}
          </span>
          <span className="text-[10px] text-gray-400 uppercase">SKU: {product.id.substring(0, 6).toUpperCase()}</span>
        </div>
      </div>
    </motion.div>
  );
}

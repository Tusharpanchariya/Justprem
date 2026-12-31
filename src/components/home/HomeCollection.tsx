"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useHarmoniums } from "@/hooks/useLivePrices";
import { shippingLine } from "@/lib/shippingTime";
import { OnDemandBadge } from "@/components/harmoniums/OnDemandBadge";
import { getCardImageUrl } from "@/lib/media/harmoniumImages";

const ON_DEMAND_SECTION_IDS = ["8", "9", "10"];

export function HomeCollection() {
  // The others have their place in the On Demand part of the home page.
  const displayProducts = useHarmoniums().filter((product) => !ON_DEMAND_SECTION_IDS.includes(product.id));

  return (
    <section className="bg-ivory px-6 py-20 md:py-32">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 md:mb-16 gap-4 md:gap-6">
          <div>
            <motion.h2 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="font-serif text-[clamp(1.75rem,5vw,3rem)] text-charcoal uppercase tracking-widest mb-2 md:mb-4 leading-tight"
            >
              The Collection
            </motion.h2>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-charcoal/60 uppercase tracking-widest text-xs"
            >
              Unfolding the path of Bhakti
            </motion.p>
          </div>
          
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <Link 
              href="/harmoniums"
              className="inline-flex min-h-11 items-center text-xs uppercase tracking-widest border-b border-charcoal pb-1 hover:text-saffron hover:border-saffron transition-colors"
            >
              View All Instruments
            </Link>
          </motion.div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">
          {displayProducts.map((product, idx) => (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: idx * 0.2 }}
              key={product.id}
              className="group flex flex-col"
            >
              <Link href={`/harmoniums/${product.slug}`} className="block relative aspect-square md:aspect-[4/5] bg-sandstone/20 overflow-hidden mb-3 md:mb-6 rounded-sm">
                {product.availability !== "IN_STOCK" && <OnDemandBadge />}
                <div 
                  className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 group-hover:scale-105"
                  style={{ backgroundImage: `url(${getCardImageUrl(product.image)})` }}
                />
                <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              </Link>
              
              <div className="flex flex-col flex-1">
                <p className="text-[10px] md:text-xs text-charcoal/60 uppercase tracking-widest mb-1">
                  Just Prem
                </p>
                
                <h3 className="font-serif text-sm sm:text-base md:text-xl text-charcoal leading-snug mb-1 md:mb-2">
                  <Link href={`/harmoniums/${product.slug}`} className="hover:text-saffron transition-colors">
                    {product.name}
                  </Link>
                </h3>
                
                <span className="text-xs md:text-sm tracking-widest text-charcoal/80 mb-2 md:mb-0">€{product.priceEUR.toLocaleString()}</span>
                <p className="mt-1 text-xs leading-relaxed text-charcoal/70">{shippingLine(product.availability !== "IN_STOCK")}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

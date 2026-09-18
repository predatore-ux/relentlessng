import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import BrandLogo from './BrandLogo';

export default function Hero() {
  return (
    <section className="relative min-h-[500px] md:h-[700px] bg-brand-ink text-white flex items-center px-6 md:px-12 py-24 md:py-0 overflow-hidden">
      {/* Dynamic Background Image for all sizes */}
      <div className="absolute inset-0 z-0">
        {/* Gradients for readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-brand-ink via-brand-ink/70 to-transparent z-10 hidden md:block"></div>
        <div className="absolute inset-0 bg-black/50 z-10 md:hidden"></div>
        
        <img 
          src="https://images.unsplash.com/photo-1599058945522-28d584b6f0ff?q=80&w=2000&auto=format&fit=crop" 
          alt="Relentless Brand" 
          className="w-full h-full object-cover opacity-60 md:opacity-100 transition-opacity duration-1000"
          referrerPolicy="no-referrer"
        />

        {/* Brand Logo Stamp on Athlete (Desktop) */}
        <div className="absolute right-[15%] top-1/2 -translate-y-1/2 z-20 hidden lg:block opacity-40">
           <BrandLogo className="w-24 h-24" color="white" />
        </div>

        {/* Brand Text Stencil */}
        <div className="absolute inset-0 flex items-center justify-end pointer-events-none pr-10 hidden lg:flex overflow-hidden">
          <span className="text-[180px] font-black italic text-white/[0.03] uppercase tracking-tighter rotate-12 transform translate-x-40 select-none">
            RELENTLESS
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="relative z-20 max-w-[650px] w-full">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="inline-block text-[10px] font-black uppercase tracking-[0.4em] text-brand-accent mb-6">
            MORE THAN A STYLE
          </span>
          <h1 className="text-[44px] sm:text-[56px] md:text-[80px] font-display leading-[0.9] uppercase mb-8 tracking-tighter">
            The Statement<br />of Resilience
          </h1>
          <p className="text-white/70 text-[15px] md:text-[18px] mb-10 font-medium leading-relaxed max-w-[450px]">
            New GBT Set with high-tensile fabric and moisture-wicking technology. Designed to never settle.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-5">
            <Link 
              to="/collections/new-arrivals" 
              className="px-10 py-5 bg-brand-accent text-brand-ink font-bold uppercase text-[13px] text-center transition-all hover:bg-white hover:scale-[1.02] active:scale-95 shadow-xl shadow-brand-accent/10"
            >
              Shop Collection
            </Link>
            <Link 
              to="/collections/all" 
              className="px-10 py-5 border-2 border-white/20 text-white font-bold uppercase text-[13px] text-center transition-all hover:bg-white/10 active:scale-95 backdrop-blur-sm"
            >
              Explore Gear
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

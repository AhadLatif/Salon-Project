'use client';

import { Button } from '@salon/ui';
import { ArrowRight, Building2, MapPin, Search, Sparkles } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSession } from '@/features/auth/session';

const CATEGORIES = [
  { id: 'hair', label: 'Hair & Styling', icon: '✂️', subtitle: 'Cuts, color & styling' },
  { id: 'barber', label: 'Barbershop', icon: '💈', subtitle: 'Classic grooming & fades' },
  { id: 'nails', label: 'Nails & Manicure', icon: '💅', subtitle: 'Gel, manicure & pedicure' },
  { id: 'skincare', label: 'Facials & Skin', icon: '✨', subtitle: 'Treatments & skincare' },
  { id: 'massage', label: 'Massage & Body', icon: '💆', subtitle: 'Recovery & relaxation' },
  { id: 'brows', label: 'Brows & Lashes', icon: '👁️', subtitle: 'Shaping, lifts & tints' },
];

const PREVIEW_STUDIOS = [
  {
    id: '1',
    name: 'Luxe Hair & Beauty Studio',
    category: 'Hair & Colour Specialists',
    address: 'Sample Venue • Soho, New York',
    image: '/girl-portrait-4.jpg',
    startingPrice: '$45.00',
    popularServices: ['Signature Blowout', 'Full Balayage', 'Olaplex Treatment'],
  },
  {
    id: '2',
    name: 'The Artisan Barber Club',
    category: 'Traditional Grooming & Shaves',
    address: 'Sample Venue • Mercer St, New York',
    image: '/salon_auth_hero_1791577758940.jpg',
    startingPrice: '$35.00',
    popularServices: ['Classic Scissor Cut', 'Hot Towel Beard Shave', 'Fade & Style'],
  },
  {
    id: '3',
    name: 'Aura Glow Aesthetic Spa',
    category: 'Holistic Skin & Wellness',
    address: 'Sample Venue • Grand Street, New York',
    image: '/girl-portrait-4.jpg',
    startingPrice: '$60.00',
    popularServices: ['HydraFacial Glow', 'Deep Tissue Massage', 'Lash Lift & Tint'],
  },
];

export default function MarketplacePage() {
  const { user, status } = useSession();
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string>('hair');
  const [searchQuery, setSearchQuery] = useState('');

  const handleForBusinessClick = () => {
    router.push('/for-business');
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Hero Discovery Banner */}
      <section className="relative overflow-hidden bg-primary px-4 py-16 sm:px-6 sm:py-24 lg:px-8 text-primary-foreground">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-pill border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-white" />
            <span>Consumer Marketplace Preview</span>
          </span>

          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Effortless beauty & wellness bookings.
          </h1>

          <p className="mt-4 text-sm sm:text-base text-primary-foreground/80 max-w-2xl mx-auto">
            Explore premier partner salons and beauty specialists across your city.
          </p>

          {/* Search Bar */}
          <div className="mt-8 mx-auto flex max-w-2xl flex-col sm:flex-row items-center gap-2 rounded-card bg-surface p-2 shadow-lg border border-border text-primary">
            <div className="relative flex-1 w-full flex items-center pl-3">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <input
                type="text"
                aria-label="Search services"
                placeholder="Search salons, services, or treatments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full border-none bg-transparent px-3 py-2 text-sm text-primary placeholder:text-muted-foreground focus:outline-hidden"
              />
            </div>

            <div className="hidden sm:flex items-center border-l border-border pl-3 pr-2 text-xs text-muted-foreground gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="whitespace-nowrap font-medium text-muted-foreground">
                Directory preview
              </span>
            </div>

            <Button size="lg" className="w-full sm:w-auto rounded-btn font-semibold px-6 gap-2">
              <span>Search</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Main Container */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        {/* User Status Welcome banner if logged in */}
        {status === 'authenticated' && user && (
          <section className="rounded-card border border-border bg-surface p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-lg">
                {user.fullName?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div>
                <h2 className="text-base font-semibold text-primary">
                  Welcome back, {user.fullName || 'Client'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  You are signed in to the client marketplace portal.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Categories Section */}
        <section id="categories" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-primary">Service Disciplines</h2>
              <p className="text-xs text-muted-foreground">
                Categories supported across the Salon Platform catalog.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex flex-col items-center justify-center rounded-card border p-4 text-center transition-[border-color,background-color,box-shadow] duration-150 ease-out cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-surface shadow-sm ring-1 ring-primary'
                      : 'border-border bg-surface hover:border-gray-300 hover:bg-surface-faded'
                  }`}
                >
                  <span className="text-2xl mb-1.5">{cat.icon}</span>
                  <span className="text-xs font-semibold text-primary">{cat.label}</span>
                  <span className="text-2xs text-muted-foreground mt-0.5">{cat.subtitle}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Featured Studios */}
        <section id="featured" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-primary">
                Featured Salons &amp; Studios
              </h2>
              <p className="text-xs text-muted-foreground">
                Discover top-rated partner salons and popular services in your area.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PREVIEW_STUDIOS.map((studio) => (
              <div
                key={studio.id}
                className="group flex flex-col rounded-card border border-border bg-surface overflow-hidden shadow-sm"
              >
                {/* Studio Header Image */}
                <div className="relative h-48 w-full bg-gray-100 overflow-hidden">
                  <Image
                    src={studio.image}
                    alt={studio.name}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover"
                  />
                  <div className="absolute bottom-3 left-3 rounded-pill bg-surface/90 px-2.5 py-0.5 text-2xs font-semibold text-primary backdrop-blur-xs flex items-center gap-1.5 shadow-sm">
                    <span>Featured Studio</span>
                  </div>
                </div>

                {/* Studio Info */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex-1">
                    <p className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {studio.category}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-primary">{studio.name}</h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate">{studio.address}</span>
                    </p>

                    {/* Popular Services Pills */}
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {studio.popularServices.map((srv) => (
                        <span
                          key={srv}
                          className="rounded-pill bg-surface-faded border border-border px-2 py-0.5 text-2xs font-medium text-muted-foreground"
                        >
                          {srv}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Pricing and Action */}
                  <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                    <div>
                      <span className="text-2xs text-muted-foreground block">Starting from</span>
                      <span className="text-sm font-bold text-primary">{studio.startingPrice}</span>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-btn text-xs font-semibold"
                    >
                      View Studio
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* For Salon Owners Banner */}
        <section className="rounded-card border border-border bg-gradient-to-r from-gray-900 to-gray-800 p-8 sm:p-12 text-white shadow-md">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <span className="inline-block rounded-pill border border-white/20 bg-white/10 px-2.5 py-0.5 text-2xs font-medium tracking-wide uppercase">
                Salon for Business
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Are you a Salon Owner or Stylist?
              </h2>
              <p className="text-xs text-white/80 sm:text-sm leading-relaxed">
                Use the Partner Workspace today to manage multi-staff calendars, branch schedules,
                service catalogs, cash payments, and client CRM records.
              </p>
            </div>

            <Button
              size="lg"
              onClick={handleForBusinessClick}
              className="rounded-btn bg-white text-gray-900 hover:bg-gray-100 font-semibold shrink-0 gap-2"
            >
              <Building2 className="h-4 w-4 text-gray-900" />
              <span>Set up Salon Workspace</span>
              <ArrowRight className="h-4 w-4 text-gray-900" />
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

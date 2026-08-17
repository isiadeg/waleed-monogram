import { Component, OnInit, OnDestroy, computed, inject, signal, PLATFORM_ID, Inject } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { MatButtonModule } from '@angular/material/button';
import { environment } from '../../../environments/environment';
import { MatTabsModule } from '@angular/material/tabs';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatCardModule } from '@angular/material/card';
import { Subscription } from 'rxjs';
import { AuthBaseService } from '../../services/auth.base.service';
import { MonogramBaseService } from '../../services/monogram.base.service';
import { CategoryBaseService } from '../../services/category.base.service';
import { Monogram, HomepageSettings, AppCategory } from '../../models/types';

interface Slide {
  id: number;
  monogramId?: string;
  name: string;
  description: string;
  image: string;
  category: string;
}

interface ApplicationCard {
  title: string;
  description: string;
  items: string[];
  icon: string;
  examples: string;
}

interface HeritageItem {
  title: string;
  description: string;
  image: string;
  useCase: string;
}

interface CategoryCard {
  title: string;
  description: string;
  image: string;
  queryParam: string;
}

interface MockupProduct {
  id: string;
  name: string;
  price: number;
  image: string;
  badge: string;
  stitchCount: string;
}

interface CustomerResult {
  title: string;
  description: string;
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
}

interface BlogArticle {
  title: string;
  category: string;
  description: string;
  image: string;
  readTime: string;
}

interface FAQItem {
  question: string;
  answer: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule, 
    RouterLink, 
    FormsModule,
    LucideAngularModule, 
    MatButtonModule, 
    MatTabsModule, 
    MatExpansionModule,
    MatCardModule
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class HomeComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthBaseService);
  private readonly monogramService = inject(MonogramBaseService);
  private readonly categoryService = inject(CategoryBaseService);
  readonly dbCategories = signal<AppCategory[]>([]);
  
  readonly currencyCode = environment.currency;
  private slideInterval: any;
  private subs: Subscription[] = [];
  currentSlideIndex = signal<number>(0);
  readonly currencySymbol = environment.currencySymbol || '₦';
  readonly isAdmin$ = this.authService.isAdmin();
  readonly liveMonograms = signal<Monogram[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly useLiveHomeDesigns = signal<boolean>(true);
  readonly homepageSettings = signal<HomepageSettings>({
    useLiveHomeDesigns: true,
    featuredDesignIds: [],
    showcaseDesignIds: []
  });

  // Newsletter signup state
  emailInput = signal<string>('');
  signupSuccess = signal<boolean>(false);
  
  // Auto-sliding Hero gallery
  slides: Slide[] = [
    {
      id: 1,
      name: 'The Indigo Etu Monogram',
      category: 'Traditional Nigerian Heritage',
      description: 'A classic white and gold thread monogram stitched on hand-woven deep speckled indigo Etu fabric.',
      image: '/assets/images/heritage/aso_oke_etu_monogram_1780995772748.png'
    },
    {
      id: 2,
      name: 'The Kings Drum Agbada Motif',
      category: 'Luxury Embroidery',
      description: 'Grand geometric & calligraphic heavy white-on-white cotton embroidery for traditional Agbada crowns.',
      image: '/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png'
    },
    {
      id: 3,
      name: 'The Forest Senator Tonal Emblem',
      category: 'Modern Minimalist',
      description: 'Rich dark-green forest thread embroidery with subtle three-dimensional relief on wool-blend Senator fabric.',
      image: '/assets/images/heritage/senator_tonal_monogram_green_1780995861493.png'
    },
    {
      id: 4,
      name: 'The Royal Alaari Monogram',
      category: 'Ceremonial Silk Lace',
      description: 'Heavy metallic gold and silver threads layered on magenta silk Aso Oke with traditional eyelet patterns.',
      image: '/assets/images/heritage/aso_oke_alaari_monogram_1780995889110.png'
    },
    {
      id: 5,
      name: 'The Imperial Wreath Monogram',
      category: 'Luxury Crests',
      description: 'Regal interlocking leafy wreaths in high-density gold satin stitching. Designed for towel borders and linens.',
      image: '/assets/images/heritage/imperial_wreath_monogram_1780993449775.png'
    },
    {
      id: 6,
      name: 'Classic Initials Monogram',
      category: 'Personalized Elegance',
      description: 'Timeless monogram initials with intricate scrollwork, perfect for bespoke fashion statements.',
      image: '/assets/images/heritage/borders_monogram_category.png'
    },
    {
      id: 7,
      name: 'Floral Edge Embroidery',
      category: 'Delicate Details',
      description: 'Soft floral edge details designed for premium cuffs, pocket accents, and feminine garments.',
      image: '/assets/images/heritage/floral_monogram_category.png'
    },
    {
      id: 8,
      name: 'Geometric Contrast Motif',
      category: 'Modern Structured',
      description: 'Bold geometric shapes interlaced with modern linework for contemporary tailored outfits.',
      image: '/assets/images/heritage/aso_oke_alaari_monogram_1780995889110.png'
    }
  ];

  // Applications
  applications: ApplicationCard[] = [
    {
      title: 'Fashion & Traditional Wear',
      description: 'Perfect for Nigerian and West African ceremonial attire, Senator suits, and daily fashion garments.',
      items: ['Agbada Centerpieces', 'Kaftan Chest Plates', 'Polo & Custom Shirts', 'Senator Wear Accents', 'Traditional Caps', 'Aso Oke Accessories', 'Custom Jackets'],
      icon: 'shirt',
      examples: 'Designed to accommodate heavy fabric weaves, stiff starch backings, and structured collar frames.'
    },
    {
      title: 'Luxury Personalized Gifts',
      description: 'Elevate everyday items into tailored family treasures or high-end wedding and shower souvenirs.',
      items: ['Premium Bath Towels', 'Monogrammed Spa Robes', 'Silk Handkerchiefs', 'Newborn Custom Blankets', 'Wedding Anniversary Gifts', 'Linen Napkins & Table Runners'],
      icon: 'gift',
      examples: 'Our underlay stitching prevents thread sinkage on high-pile terry cloths, fleece, and plush velours.'
    },
    {
      title: 'Corporate Branding & Apparel',
      description: 'Sleek, high-density professional designs optimized for corporate identity and industrial embroidery.',
      items: ['Company Uniforms', 'Medical Lab Coats', 'School Blazer Crests', 'Branded Executive Bags', 'Promotional Polo Caps', 'Workwear Name Badges'],
      icon: 'briefcase',
      examples: 'Maintains extreme text legibility even down to 4mm character heights through meticulous stitch map paths.'
    }
  ];

  // Traditional Wear Heritage
  heritageItems: HeritageItem[] = [
    {
      title: 'Agbada Ceremonial Splendor',
      description: 'Traditional heavy chest plates requiring strong stabilization and high thread density. Our files are engineered with optimal stitch directions to prevent fabric warping or puckering.',
      image: '/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png',
      useCase: 'Best on Brocade, Cashmere, or Heavy Cotton'
    },
    {
      title: 'Aso Oke Accessories',
      description: 'Hand-woven narrow loom Aso Oke strips feature thick, uneven weave structures. Our monogram files use double-underlay paths to anchor securely onto high-texture silk and cotton weaves.',
      image: '/assets/images/heritage/aso_oke_alaari_monogram_1780995889110.png',
      useCase: 'Best on Gele, Ipele, or Caps'
    },
    {
      title: 'Modern Senator Tonal Finishes',
      description: 'The contemporary Nigerian gentleman\'s choice. Low-contrast tonal embroidery uses thread matching the exact shade of the Senator wool, adding luxury depth through satin-stitch volume.',
      image: '/assets/images/heritage/senator_tonal_monogram_green_1780995861493.png',
      useCase: 'Best on Wool-blend, Cashmere, or Crepe'
    }
  ];

  // Dynamic Categories will replace this
  categories: CategoryCard[] = [];

  readonly displaySlides = computed<Slide[]>(() => {
    const settings = this.homepageSettings();
    const list = this.liveMonograms();
    
    let selectedMonograms: Monogram[] = [];
    if (settings.showcaseDesignIds && settings.showcaseDesignIds.length > 0) {
      selectedMonograms = settings.showcaseDesignIds
        .map(id => list.find(m => m.id === id))
        .filter((m): m is Monogram => !!m);
    }

    if (selectedMonograms.length === 0) {
      selectedMonograms = list.slice(0, 8);
    }

    const liveSlides = selectedMonograms.map((item, index) => ({
      id: index + 1,
      monogramId: item.id,
      name: item.name,
      category: item.category,
      description: item.description,
      image: item.thumbnailUrl
    }));

    return liveSlides;
  });

  readonly displayCategories = computed<CategoryCard[]>(() => {
    return this.dbCategories().map(db => ({
      title: db.name,
      description: db.description,
      image: db.imageUrl,
      queryParam: db.name
    }));
  });

  // Showcase Products (Mockups for showcase tabs)
  fallbackFeaturedProducts: MockupProduct[] = [
    { id: 'mock_mono_1', name: 'Imperial Royal Wreath', price: 5000, image: '/assets/images/heritage/imperial_wreath_monogram_1780993449775.png', badge: 'Featured', stitchCount: '14,500' },
    { id: 'mock_mono_3', name: 'Yoruba Kings Drum', price: 12000, image: '/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png', badge: 'Featured', stitchCount: '34,200' },
    { id: 'mock_mono_4', name: 'The Royal Alaari Silk Crest', price: 8500, image: '/assets/images/heritage/aso_oke_alaari_monogram_1780995889110.png', badge: 'Featured', stitchCount: '22,400' }
  ];

  readonly featuredProducts = computed<MockupProduct[]>(() => {
    const settings = this.homepageSettings();
    const list = this.liveMonograms();

    let selectedMonograms: Monogram[] = [];
    if (settings.featuredDesignIds && settings.featuredDesignIds.length > 0) {
      selectedMonograms = settings.featuredDesignIds
        .map(id => list.find(m => m.id === id))
        .filter((m): m is Monogram => !!m);
    }

    if (selectedMonograms.length === 0) {
      selectedMonograms = list.slice(0, 8);
    }

    return this.toShowcaseProducts(selectedMonograms, 'Featured');
  });

  readonly newArrivalProducts = computed<MockupProduct[]>(() => {
    return this.toShowcaseProducts(
      this.sortByCreatedAt(this.liveMonograms()).slice(0, 8),
      'New'
    );
  });

  readonly popularPickProducts = computed<MockupProduct[]>(() => {
    const list = [...this.liveMonograms()];
    if (list.length === 0) {
      return this.toShowcaseProducts([], 'Trending');
    }

    const scored = list.map(m => {
      const views = m.views || 0;
      const purchases = m.purchaseCount || 0;
      const score = views + (purchases * 10);
      return { monogram: m, score };
    });

    const maxScore = Math.max(...scored.map(s => s.score));

    let trendingMonograms: Monogram[] = [];
    if (maxScore > 0) {
      scored.sort((a, b) => b.score - a.score);
      trendingMonograms = scored.map(s => s.monogram).slice(0, 8);
    } else {
      trendingMonograms = list.slice(0, 8);
    }

    return this.toShowcaseProducts(trendingMonograms, 'Trending');
  });

  readonly kaftanProducts = computed<MockupProduct[]>(() => {
    const list = this.liveMonograms().filter(m => m.category?.toLowerCase() === 'kaftan');
    return this.toShowcaseProducts(list.slice(0, 8), 'Kaftan');
  });

  readonly agbadaProducts = computed<MockupProduct[]>(() => {
    const list = this.liveMonograms().filter(m => m.category?.toLowerCase() === 'agbada');
    return this.toShowcaseProducts(list.slice(0, 8), 'Agbada');
  });

  activeTab = signal<string>('featured');

  setTab(tab: string) {
    this.activeTab.set(tab);
  }

  readonly currentTabProducts = computed<MockupProduct[]>(() => {
    switch (this.activeTab()) {
      case 'new': return this.newArrivalProducts();
      case 'trending': return this.popularPickProducts();
      case 'kaftan': return this.kaftanProducts();
      case 'agbada': return this.agbadaProducts();
      case 'featured':
      default: return this.featuredProducts();
    }
  });

  // Before / After Customer Gallery
  customerResults: CustomerResult[] = [
    {
      title: 'Traditional Wedding Agbada',
      description: 'Turned a plain ivory brocade fabric into a luxurious ceremonial Agbada. Stitch files calculated specifically for high-volume gold thread.',
      before: 'Ivory Brocade Fabric',
      after: 'Embroidered Yoruba Agbada Centerpiece',
      beforeLabel: 'Plain Fabric',
      afterLabel: 'Embroidered Finish'
    },
    {
      title: 'Custom Velvet Lounge Slippers',
      description: 'A custom-made monogram script sewn onto plush velvet. The stitch file incorporates high satin underlay so threads ride perfectly on top of the velvet nap.',
      before: 'Plain Velvet Slipper Blank',
      after: 'Monogrammed Royal Slipper',
      beforeLabel: 'Plain Blank',
      afterLabel: 'Custom Crested'
    },
    {
      title: 'Premium Linen Towel Set',
      description: 'Upgraded plain white Turkish towels into premium five-star hotel towels using our Imperial Wreath Crest.',
      before: 'Standard White Terry Towel',
      after: 'Monogrammed Luxury Towel Set',
      beforeLabel: 'Standard Towel',
      afterLabel: 'Embroidered Monogram'
    }
  ];

  // Blog Section
  articles: BlogArticle[] = [
    {
      title: 'Resilient Embroidery on Traditional Aso Oke',
      category: 'Nigerian Fashion Insights',
      description: 'Understanding thread pull and fabric warping when digitizing monograms on hand-woven heavy silk strips.',
      image: '/assets/images/heritage/aso_oke_etu_monogram_1780995772748.png',
      readTime: '6 min read'
    },
    {
      title: 'The Art of Tonal Senator Wear Embroidery',
      category: 'Modern Kaftan Trends',
      description: 'How matching wool fabrics with identical thread colors creates highly sophisticated, modern 3D monogram looks.',
      image: '/assets/images/heritage/senator_tonal_monogram_green_1780995861493.png',
      readTime: '4 min read'
    },
    {
      title: 'Stitch Direction & Stabilization for Agbada Chests',
      category: 'Embroidery Best Practices',
      description: 'A complete technical guide on using correct tear-away backings and choosing optimal run-stitch directions.',
      image: '/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png',
      readTime: '8 min read'
    }
  ];

  // FAQ
  faqs: FAQItem[] = [
    {
      question: 'How do I buy a design? What is the purchase process?',
      answer: 'All orders are processed directly through WhatsApp for maximum personal support and customized tailoring options. Simply tap the "Order via WhatsApp" button on any design\'s details page. This opens a direct chat with our sales team where you can request custom initials, sizing variations, or specify your embroidery machine. Our team will provide easy offline payment details.'
    },
    {
      question: 'What payment methods do you accept?',
      answer: 'We support safe off-site manual payments, including direct bank transfers (to our local Naira bank accounts) and mobile money / electronic transfers for international designers. Your WhatsApp sales agent will provide complete invoice details and transfer instructions.'
    },
    {
      question: 'How soon after paying off-site can I download my files?',
      answer: 'Once you complete your direct bank transfer, simply send a screenshot or receipt of the transaction to your agent in the WhatsApp chat. An admin will instantly verify the transfer off-site and activate the designs in your account. The files will show up immediately under your "My Purchases" tab.'
    },
    {
      question: 'Where are my purchased files stored? Can I re-download them?',
      answer: 'All activated purchases are permanently linked to your personal account dashboard. Simply sign in at any time to find your files under the "My Purchases" tab. You receive unlimited lifetime re-downloads and lifetime file storage of your embroidery designs.'
    },
    {
      question: 'What file formats do I receive on download?',
      answer: 'Every download includes a comprehensive ZIP folder containing all major commercial and domestic machine formats: DST (Tajima), PES (Brother), JEF (Janome), EXP (Melco), HUS (Husqvarna), VP3 (Pfaff), and VIP. We also include a detailed PDF stitch map specifying color sequences, stitch counts, and dimensional scaling.'
    },
    {
      question: 'Can I use these designs on heavy traditional fabric like Aso Oke, Senator wool, or Agbada?',
      answer: 'Absolutely! Our designs are professionally digitized with advanced underlay compensation. They are structurally engineered to ride cleanly on hand-woven heavy-loom Aso Oke strips, coarse linen, stiff starched Agbada cottons, and wool-blend Senator fabrics without nesting, ripping, slipping, or warping.'
    },
    {
      question: 'Do your designs come with a commercial license for my tailoring shop?',
      answer: 'Yes! All digital monogram files include an unlimited commercial production license. You are fully authorized to stitch these designs onto garments and items for resale in your design studio, local boutique, or tailoring workshop. The digital stitch files themselves cannot be resold or redistributed.'
    }
  ];

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.startSlideshow();
    }

    this.subs.push(
      this.monogramService.getHomepageSettings().subscribe({
        next: settings => {
          if (settings) {
            this.homepageSettings.set(settings);
            this.useLiveHomeDesigns.set(settings.useLiveHomeDesigns);
          }
        },
        error: err => console.error('Failed to load homepage settings:', err)
      })
    );

    this.subs.push(
      this.monogramService.getMonograms().subscribe({
        next: list => {
          this.liveMonograms.set(list);
          this.isLoading.set(false);
        },
        error: err => {
          console.error('Failed to load monograms for home imagery:', err);
          this.isLoading.set(false);
        }
      })
    );

    this.subs.push(
      this.categoryService.getCategories().subscribe({
        next: (list) => {
          this.dbCategories.set(list);
        },
        error: (err) => console.error('Failed to load categories on home:', err)
      })
    );
  }

  ngOnDestroy(): void {
    this.stopSlideshow();
    this.subs.forEach(s => s.unsubscribe());
  }

  startSlideshow(): void {
    this.slideInterval = setInterval(() => {
      this.currentSlideIndex.update(idx => (idx + 1) % this.displaySlides().length);
    }, 4500);
  }

  stopSlideshow(): void {
    if (this.slideInterval) {
      clearInterval(this.slideInterval);
    }
  }

  setSlide(index: number): void {
    this.currentSlideIndex.set(index);
    if (isPlatformBrowser(this.platformId)) {
      this.stopSlideshow();
      this.startSlideshow(); // Reset interval
    }
  }

  async setHomeImageSource(useLive: boolean): Promise<void> {
    this.useLiveHomeDesigns.set(useLive);
    this.currentSlideIndex.set(0);
    const current = { ...this.homepageSettings(), useLiveHomeDesigns: useLive };
    try {
      await this.monogramService.updateHomepageSettings(current);
    } catch (err) {
      console.error('Failed to update home imagery source setting:', err);
    }
  }

  private shuffleMonograms(list: Monogram[]): Monogram[] {
    return [...list].sort(() => Math.random() - 0.5);
  }

  private toShowcaseProducts(monograms: Monogram[], badge: string): MockupProduct[] {
    if (!monograms.length) {
      return [];
    }

    return monograms.map(item => ({
      id: item.id,
      name: item.name,
      price: Number(item.price) || 0,
      image: item.thumbnailUrl,
      badge,
      stitchCount: item.stitchCount ? item.stitchCount.toLocaleString() : ''
    }));
  }

  private sortByCreatedAt(monograms: Monogram[]): Monogram[] {
    return [...monograms].sort((a, b) => this.toDateMs(b.createdAt) - this.toDateMs(a.createdAt));
  }

  private toDateMs(value: any): number {
    if (!value) return 0;
    if (typeof value.toDate === 'function') return value.toDate().getTime();
    if (typeof value === 'object' && 'seconds' in value) return value.seconds * 1000;

    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  onNewsletterSubmit(event: Event): void {
    event.preventDefault();
    if (this.emailInput().trim() && this.emailInput().includes('@')) {
      // Mock API call
      this.signupSuccess.set(true);
      this.emailInput.set('');
    }
  }

  scrollSection(element: HTMLElement, direction: 'left' | 'right') {
    const scrollAmount = window.innerWidth * 0.85;
    if (direction === 'left') {
      element.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    } else {
      element.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  }
}

import { Component, OnInit, AfterViewInit, OnDestroy, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { PlaceService } from '../../../admin/services/place.service';
import { TouristPlaceService } from '../../services/tourist-place.service';
import { ConfigurationService } from '../../../admin/services/configuration.service';
import { PublicityService } from '../../../admin/services/publicity.service';
import { ItineraryService } from '../../services/itinerary.service';
import { TouristPlaceDetailsDto, TouristPlaceFilterRequestDto } from '../../models/tourist-place.model';
import { ItineraryDayDto, ItineraryDetailsDto } from '../../models/itinerary.model';
import { CategoryLookupDto } from '../../../admin/models/place.model';
import { SystemConfigDto } from '../../../admin/models/configuration.model';
import { BusinessDetailsDto } from '../../../admin/models/publicity.model';

interface PublicidadAnuncio {
  id: number;
  negocioName: string;
  category: string;
  location: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  whatsappNumber: string;
  linkGoogleMaps?: string | null;
}

declare var bootstrap: any;

@Component({
  selector: 'app-home.page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('destinosSection') destinosSection?: ElementRef<HTMLElement>;

  destinos: TouristPlaceDetailsDto[] = [];
  categorias: CategoryLookupDto[] = [];

  systemConfig: SystemConfigDto = {
    idSystemConfig: 0,
    titleMain: 'Explora la Bella Durmiente',
    subtitle: 'Descubre cataratas cristalinas, cuevas misteriosas y la magia inexplorada de Tingo María.',
    urlImageMain: 'img/selva3.png',
    urlLoginImage: ''
  };

  cargando: boolean = true;
  categoriaActivaId: number = 0;

  totalPages: number = 0;
  totalItems: number = 0;

  filtros: TouristPlaceFilterRequestDto = {
    searchTerm: '',
    idCategoryOfPlace: 0,
    pageNumber: 1,
    pageSize: 9
  };

  favoritosLocales: Set<number> = new Set<number>();
  private readonly buscadorSubject = new Subject<string>();

  destinoSeleccionadoParaItinerario: TouristPlaceDetailsDto | null = null;
  itinerarioActual: ItineraryDetailsDto | null = null;
  diasDisponiblesItinerario: ItineraryDayDto[] = [];
  diaSeleccionado: number = 1;
  cargandoDiasItinerario: boolean = false;
  guardandoItinerario: boolean = false;
  idAccount: number = 1;

  anunciosPublicitarios: PublicidadAnuncio[] = [];

  constructor(
    private readonly placeService: PlaceService,
    private readonly touristPlaceService: TouristPlaceService,
    private readonly configService: ConfigurationService,
    private readonly publicityService: PublicityService,
    private readonly itineraryService: ItineraryService,
    private readonly cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.idAccount = this.resolverIdAccount();
    this.cargarDatosIniciales();
    this.inicializarBuscadorReactivo();
  }

  private resolverIdAccount(): number {
    const rawKeys = ['tingogo_account', 'currentUser', 'user', 'account', 'idAccount'];
    for (const key of rawKeys) {
      const val = localStorage.getItem(key) || sessionStorage.getItem(key);
      if (!val) continue;

      const parsedNum = Number(val);
      if (!Number.isNaN(parsedNum) && parsedNum > 0) {
        return parsedNum;
      }

      try {
        const obj = JSON.parse(val);
        const candidate = obj?.idAccount ?? obj?.IdAccount ?? obj?.id ?? obj?.user?.idAccount;
        if (typeof candidate === 'number' && candidate > 0) {
          return candidate;
        }
      } catch {
        // Ignorar valores no JSON
      }
    }
    return 1;
  }

  ngAfterViewInit(): void {
    this.iniciarCarrusel();
  }

  private iniciarCarrusel(): void {
    setTimeout(() => {
      const carouselEl = document.getElementById('autoSponsorCarousel');
      if (carouselEl && typeof bootstrap !== 'undefined') {
        const existing = bootstrap.Carousel.getInstance(carouselEl);
        if (existing) {
          existing.dispose();
        }
        new bootstrap.Carousel(carouselEl, {
          interval: 4500,
          ride: 'carousel',
          pause: 'hover'
        });
      }
    }, 300);
  }

  private mapearSponsorsGlobales(items: BusinessDetailsDto[]): PublicidadAnuncio[] {
    return items.map((b) => {
      const rawMapLink = (b.linkGoogleMaps || '').trim();
      return {
        id: b.idBusiness,
        negocioName: b.name,
        category: b.categoryName || 'Comercio Aliado',
        location: b.address || 'Tingo María',
        title: b.name,
        subtitle: b.shortDescription || 'Comercio recomendado en TingoGo.',
        imageUrl: (b.imageUrl || '').trim() || 'img/selva3.png',
        whatsappNumber: (b.whatsappNumber || '').replace(/^\+?51\s*/, '').trim(),
        linkGoogleMaps: rawMapLink !== '' ? rawMapLink : null
      };
    });
  }

  getSponsorBannerBackground(imageUrl: string): string {
    const cleanUrl = (imageUrl || 'img/selva3.png').replace(/"/g, '%22');
    return `linear-gradient(90deg, rgba(7, 42, 26, 0.92) 0%, rgba(7, 42, 26, 0.68) 55%, rgba(7, 42, 26, 0.22) 100%), url("${cleanUrl}")`;
  }

  cargarDatosIniciales(): void {
    this.cargando = true;
    forkJoin({
      categoriasRes: this.placeService.getPlacesCategories().pipe(catchError(() => of(null))),
      destinosRes: this.touristPlaceService.getTouristPlaces(this.filtros).pipe(catchError(() => of(null))),
      configRes: this.configService.getSystemConfig().pipe(catchError(() => of(null))),
      sponsorsRes: this.publicityService.getGlobalSponsors().pipe(catchError(() => of(null)))
    }).subscribe({
      next: (res) => {
        if (res.categoriasRes?.isSuccess && res.categoriasRes.value) {
          this.categorias = res.categoriasRes.value;
        }
        if (res.destinosRes?.isSuccess && res.destinosRes.value) {
          this.destinos = res.destinosRes.value.items;
          this.totalPages = res.destinosRes.value.totalPages;
          this.totalItems = res.destinosRes.value.totalItems;
        }
        if (res.configRes?.isSuccess && res.configRes.value) {
          if (res.configRes.value.titleMain) {
            this.systemConfig.titleMain = res.configRes.value.titleMain;
          }
          if (res.configRes.value.subtitle) {
            this.systemConfig.subtitle = res.configRes.value.subtitle;
          }
          if (res.configRes.value.urlImageMain) {
            this.systemConfig.urlImageMain = res.configRes.value.urlImageMain;
          }
        }
        if (res.sponsorsRes?.isSuccess && Array.isArray(res.sponsorsRes.value)) {
          this.anunciosPublicitarios = this.mapearSponsorsGlobales(res.sponsorsRes.value);
          this.iniciarCarrusel();
        }
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al inicializar la landing de TingoGo:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  private desplazarADestinos(): void {
    setTimeout(() => {
      this.destinosSection?.nativeElement.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 80);
  }

  private inicializarBuscadorReactivo(): void {
    this.buscadorSubject.pipe(
      debounceTime(350),
      distinctUntilChanged()
    ).subscribe((term) => {
      const tieneTexto = term.trim().length > 0;
      this.consultarDestinos(true, tieneTexto);
    });
  }

  onSearchInput(): void {
    this.buscadorSubject.next(this.filtros.searchTerm ?? '');
  }

  filtrarPorCategoria(idCategory: number): void {
    this.categoriaActivaId = idCategory;
    this.filtros.idCategoryOfPlace = idCategory;
    this.consultarDestinos(true);
  }

  consultarDestinos(reiniciarPagina: boolean = false, hacerScroll: boolean = false): void {
    if (reiniciarPagina) this.filtros.pageNumber = 1;
    this.cargando = true;

    this.touristPlaceService.getTouristPlaces(this.filtros).subscribe({
      next: (res) => {
        if (res.isSuccess && res.value) {
          this.destinos = res.value.items;
          this.totalPages = res.value.totalPages;
          this.totalItems = res.value.totalItems;
        }
        this.cargando = false;
        this.cdr.detectChanges();

        if (hacerScroll) {
          this.desplazarADestinos();
        }
      },
      error: (err) => {
        console.error('Error al filtrar destinos públicos:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  cambiarPagina(nuevaPagina: number): void {
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPages) {
      this.filtros.pageNumber = nuevaPagina;
      this.consultarDestinos(false, true);
    }
  }

  toggleFavorito(idPlace: number): void {
    if (this.favoritosLocales.has(idPlace)) {
      this.favoritosLocales.delete(idPlace);
    } else {
      this.favoritosLocales.add(idPlace);
    }
  }

  esFavorito(idPlace: number): boolean {
    return this.favoritosLocales.has(idPlace);
  }

  ngOnDestroy(): void {
    this.buscadorSubject.complete();
  }

  abrirModalItinerario(destino: TouristPlaceDetailsDto): void {
    this.destinoSeleccionadoParaItinerario = destino;
    this.cargandoDiasItinerario = true;

    const modalElement = document.getElementById('modalItinerario');
    if (modalElement && typeof bootstrap !== 'undefined') {
      const modal = bootstrap.Modal.getOrCreateInstance(modalElement);
      modal.show();
    }

    this.itineraryService.getItineraryByAccount(this.idAccount, 'Mi viaje a Tingo María').subscribe({
      next: (res) => {
        const data = (res as { data?: ItineraryDetailsDto; value?: ItineraryDetailsDto })?.data
          ?? (res as { value?: ItineraryDetailsDto })?.value;

        if (res.isSuccess && data) {
          this.itinerarioActual = data;
          this.diasDisponiblesItinerario = [...(data.days || [])].sort((a, b) => a.dayNumber - b.dayNumber);
          if (this.diasDisponiblesItinerario.length > 0) {
            this.diaSeleccionado = this.diasDisponiblesItinerario[0].dayNumber;
          } else {
            this.diaSeleccionado = 1;
          }
        }
        this.cargandoDiasItinerario = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar días del itinerario:', err);
        this.cargandoDiasItinerario = false;
        this.cdr.detectChanges();
      }
    });
  }

  confirmarAgregarItinerario(): void {
    if (!this.destinoSeleccionadoParaItinerario || this.guardandoItinerario) return;

    const idPlace = this.destinoSeleccionadoParaItinerario.idPlace;
    const nombreDestino = this.destinoSeleccionadoParaItinerario.name;
    const numeroDia = Number(this.diaSeleccionado) || 1;

    this.guardandoItinerario = true;

    const agregarAItem = (day: ItineraryDayDto) => {
      this.itineraryService.addItem({
        idItineraryDay: day.idItineraryDay,
        idAccount: this.idAccount,
        idPlace,
        startTime: '09:00:00',
        endTime: '11:30:00'
      }).subscribe({
        next: (res) => {
          this.guardandoItinerario = false;
          if (res.isSuccess) {
            const modalElement = document.getElementById('modalItinerario');
            if (modalElement && typeof bootstrap !== 'undefined') {
              const modal = bootstrap.Modal.getInstance(modalElement);
              modal?.hide();
            }
            alert(`¡"${nombreDestino}" agregado con éxito al Día ${day.dayNumber} de tu itinerario!`);
          } else {
            alert(res.errorMessage || 'No se pudo agregar el destino al itinerario.');
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Error al guardar destino en el itinerario:', err);
          this.guardandoItinerario = false;
          alert('Ocurrió un error al guardar en el itinerario.');
          this.cdr.detectChanges();
        }
      });
    };

    const diaExistente = this.diasDisponiblesItinerario.find(d => d.dayNumber === numeroDia);
    if (diaExistente?.idItineraryDay) {
      agregarAItem(diaExistente);
    } else if (this.itinerarioActual?.idItinerary) {
      this.itineraryService.addDay({
        idItinerary: this.itinerarioActual.idItinerary,
        idAccount: this.idAccount,
        dayNumber: numeroDia
      }).subscribe({
        next: (res) => {
          const createdDay = (res as { data?: ItineraryDayDto; value?: ItineraryDayDto })?.data
            ?? (res as { value?: ItineraryDayDto })?.value;

          if (res.isSuccess && createdDay) {
            this.diasDisponiblesItinerario.push(createdDay);
            agregarAItem(createdDay);
          } else {
            this.guardandoItinerario = false;
            alert(res.errorMessage || 'No se pudo crear el día seleccionado.');
            this.cdr.detectChanges();
          }
        },
        error: (err) => {
          console.error('Error al crear día del itinerario:', err);
          this.guardandoItinerario = false;
          this.cdr.detectChanges();
        }
      });
    } else {
      this.guardandoItinerario = false;
    }
  }

  contactarSponsor(whatsappNumber: string, negocioNombre: string): void {
    const cleanDigits = (whatsappNumber || '').replace(/\D/g, '');
    const phone = cleanDigits.startsWith('51') ? cleanDigits : `51${cleanDigits}`;
    const mensaje = encodeURIComponent(`Hola, vi la publicidad de su negocio "${negocioNombre}" en TingoGo y deseo consultar sobre sus servicios.`);
    window.open(`https://wa.me/${phone}?text=${mensaje}`, '_blank');
  }
}
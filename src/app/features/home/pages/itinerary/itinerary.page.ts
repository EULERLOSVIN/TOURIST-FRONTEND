import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ItineraryService } from '../../services/itinerary.service';
import { PublicityService } from '../../../admin/services/publicity.service';
import {
  ItineraryDetailsDto,
  ItineraryDayDto,
  ItineraryItemDto
} from '../../models/itinerary.model';
import { BusinessDetailsDto } from '../../../admin/models/publicity.model';

interface SponsorComercial {
  id: number;
  name: string;
  category: string;
  imageUrl: string;
  shortDescription: string;
  priceLevel: string;
}

type CampoLogistica = 'hotel' | 'desayuno' | 'almuerzo' | 'cena';

@Component({
  selector: 'app-itinerary.page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './itinerary.page.html',
  styleUrls: ['./itinerary.page.scss']
})
export class ItineraryPage implements OnInit, OnDestroy {
  itinerary: ItineraryDetailsDto | null = null;
  activeDayNumber: number = 1;
  modoImpresionCompleto: boolean = false;
  imprimiendoDia: boolean = false;
  cargando: boolean = true;
  guardando: boolean = false;

  startDate: string = '';
  endDate: string = '';
  idAccount: number = 1;

  private draggedItemIndex: number | null = null;
  dragOverItemIndex: number | null = null;
  dragOverDayNumber: number | null = null;
  dragOverCampo: CampoLogistica | null = null;
  dragInvalidCampo: CampoLogistica | null = null;

  private autoScrollInterval: ReturnType<typeof setInterval> | null = null;
  private ultimoClientY: number | null = null;

  hotelesDisponibles: SponsorComercial[] = [];
  restaurantesDisponibles: SponsorComercial[] = [];

  private draggedSponsor: { sponsor: SponsorComercial; tipo: string } | null = null;

  private readonly onDocumentDragOver = (event: DragEvent): void => {
    if (this.draggedItemIndex === null && this.draggedSponsor === null) return;
    event.preventDefault();
    if (event.clientY > 0) {
      this.ultimoClientY = event.clientY;
      this.actualizarAutoScroll();
    }
  };

  private readonly onDocumentDragEnd = (): void => {
    this.limpiarEstadoArrastre();
  };

  private readonly onDocumentDrop = (): void => {
    this.limpiarEstadoArrastre();
  };

  constructor(
    private readonly itineraryService: ItineraryService,
    private readonly publicityService: PublicityService,
    private readonly cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.idAccount = this.resolverIdAccount();
    document.addEventListener('dragover', this.onDocumentDragOver);
    document.addEventListener('dragend', this.onDocumentDragEnd);
    document.addEventListener('drop', this.onDocumentDrop);
    this.cargarDatosReales();
  }

  ngOnDestroy(): void {
    this.limpiarEstadoArrastre();
    document.removeEventListener('dragover', this.onDocumentDragOver);
    document.removeEventListener('dragend', this.onDocumentDragEnd);
    document.removeEventListener('drop', this.onDocumentDrop);
  }

  private limpiarEstadoArrastre(): void {
    this.detenerAutoScroll();
    this.draggedItemIndex = null;
    this.dragOverItemIndex = null;
    this.dragOverDayNumber = null;
    this.dragOverCampo = null;
    this.dragInvalidCampo = null;
    this.draggedSponsor = null;
  }

  private actualizarAutoScroll(): void {
    const umbral = 135;
    const paso = 18;
    const y = this.ultimoClientY;

    if (y === null) {
      this.detenerAutoScroll();
      return;
    }

    let direccion = 0;
    if (y < umbral) {
      direccion = -paso;
    } else if (y > window.innerHeight - umbral) {
      direccion = paso;
    }

    if (direccion === 0) {
      this.detenerAutoScroll();
      return;
    }

    if (this.autoScrollInterval === null) {
      this.autoScrollInterval = setInterval(() => {
        const currentY = this.ultimoClientY;
        if (currentY === null) {
          this.detenerAutoScroll();
          return;
        }
        let delta = 0;
        if (currentY < umbral) {
          delta = -paso;
        } else if (currentY > window.innerHeight - umbral) {
          delta = paso;
        }
        if (delta === 0) {
          this.detenerAutoScroll();
          return;
        }
        const root = (document.scrollingElement || document.documentElement) as HTMLElement;
        root.scrollTop = Math.max(0, Math.min(root.scrollHeight, root.scrollTop + delta));
        window.scrollBy(0, delta);
      }, 25);
    }
  }

  private detenerAutoScroll(): void {
    if (this.autoScrollInterval !== null) {
      clearInterval(this.autoScrollInterval);
      this.autoScrollInterval = null;
    }
    this.ultimoClientY = null;
  }

  private obtenerFechaHoyIso(): string {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  get estaVencido(): boolean {
    const fechaFin = (this.endDate || this.itinerary?.endDate || '').trim();
    if (!fechaFin) return false;
    return fechaFin.substring(0, 10) < this.obtenerFechaHoyIso();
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

  private normalizarHoraInput(hora?: string | null, porDefecto: string = '09:00'): string {
    if (!hora) return porDefecto;
    return hora.length >= 5 ? hora.substring(0, 5) : porDefecto;
  }

  private formatearHoraParaBackend(hora?: string | null): string | null {
    if (!hora || !hora.trim()) return null;
    const limpia = hora.trim();
    return limpia.length === 5 ? `${limpia}:00` : limpia;
  }

  cargarDatosReales(): void {
    this.cargando = true;

    forkJoin({
      itineraryRes: this.itineraryService
        .getItineraryByAccount(this.idAccount, 'Mi viaje a Tingo María')
        .pipe(catchError(() => of(null))),
      sponsorsRes: this.publicityService
        .getGlobalSponsors()
        .pipe(catchError(() => of(null)))
    }).subscribe({
      next: ({ itineraryRes, sponsorsRes }) => {
        if (itineraryRes?.isSuccess && itineraryRes.value) {
          this.itinerary = itineraryRes.value;
          this.itinerary.days = [...(this.itinerary.days || [])].sort((a, b) => a.dayNumber - b.dayNumber);

          this.itinerary.days.forEach(day => {
            day.lodgingName = day.lodgingName || '';
            day.breakfastPlace = day.breakfastPlace || '';
            day.lunchPlace = day.lunchPlace || '';
            day.dinnerPlace = day.dinnerPlace || '';
            day.items = [...(day.items || [])]
              .sort((a, b) => a.itemOrder - b.itemOrder)
              .map(item => ({
                ...item,
                imageUrl: (item.imageUrl || '').trim() || 'img/selva3.png',
                startTime: this.normalizarHoraInput(item.startTime, '09:00'),
                endTime: this.normalizarHoraInput(item.endTime, '11:30')
              }));
          });

          this.startDate = this.itinerary.startDate || '';
          this.endDate = this.itinerary.endDate || '';

          if (this.itinerary.days.length > 0 && !this.itinerary.days.some(d => d.dayNumber === this.activeDayNumber)) {
            this.activeDayNumber = this.itinerary.days[0].dayNumber;
          }
        }

        const negocios: BusinessDetailsDto[] =
          (sponsorsRes as { data?: BusinessDetailsDto[]; value?: BusinessDetailsDto[] })?.data
          ?? (sponsorsRes as { value?: BusinessDetailsDto[] })?.value
          ?? [];

        if (sponsorsRes?.isSuccess && Array.isArray(negocios)) {
          this.clasificarComercios(negocios);
        }

        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar el itinerario desde el backend:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  private clasificarComercios(comercios: BusinessDetailsDto[]): void {
    const hoteles: SponsorComercial[] = [];
    const restaurantes: SponsorComercial[] = [];

    for (const b of comercios) {
      const cat = (b.categoryName || '').toLowerCase();
      const mapped: SponsorComercial = {
        id: b.idBusiness,
        name: b.name,
        category: b.categoryName || 'Comercio Aliado',
        imageUrl: (b.imageUrl || '').trim() || 'img/selva3.png',
        shortDescription: b.shortDescription || b.address || 'Comercio aliado en TingoGo.',
        priceLevel: b.address || 'Tingo María'
      };

      if (cat.includes('hotel') || cat.includes('hosped') || cat.includes('aloj') || cat.includes('lodge')) {
        hoteles.push(mapped);
      } else {
        restaurantes.push(mapped);
      }
    }

    this.hotelesDisponibles = hoteles;
    this.restaurantesDisponibles = restaurantes;
  }

  get activeDay(): ItineraryDayDto {
    const encontrado = this.itinerary?.days.find(d => d.dayNumber === this.activeDayNumber);
    if (encontrado) {
      return encontrado;
    }
    return this.itinerary?.days[0] || {
      idItineraryDay: 0,
      idItinerary: this.itinerary?.idItinerary || 0,
      dayNumber: this.activeDayNumber,
      date: this.startDate || '',
      lodgingName: '',
      breakfastPlace: '',
      lunchPlace: '',
      dinnerPlace: '',
      items: []
    };
  }

  guardarCabecera(): void {
    if (!this.itinerary || !this.itinerary.idItinerary) return;

    this.guardando = true;
    this.itineraryService.updateItineraryHeader({
      idItinerary: this.itinerary.idItinerary,
      idAccount: this.idAccount,
      title: this.itinerary.title,
      startDate: this.startDate || this.itinerary.startDate,
      endDate: this.endDate || this.itinerary.endDate
    }).subscribe({
      next: (res) => {
        if (res.isSuccess) {
          this.itinerary!.startDate = this.startDate;
          this.itinerary!.endDate = this.endDate;
        }
        this.guardando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al actualizar cabecera del itinerario:', err);
        this.guardando = false;
        this.cdr.detectChanges();
      }
    });
  }

  guardarLogisticaDia(day: ItineraryDayDto = this.activeDay): void {
    if (!day.idItineraryDay) return;

    this.itineraryService.updateDayLogistics({
      idItineraryDay: day.idItineraryDay,
      idAccount: this.idAccount,
      lodgingName: day.lodgingName,
      breakfastPlace: day.breakfastPlace,
      lunchPlace: day.lunchPlace,
      dinnerPlace: day.dinnerPlace
    }).subscribe({
      error: (err) => console.error('Error al guardar logística del día:', err)
    });
  }

  limpiarCampoLogistica(campo: CampoLogistica): void {
    const day = this.activeDay;
    if (campo === 'hotel') day.lodgingName = '';
    if (campo === 'desayuno') day.breakfastPlace = '';
    if (campo === 'almuerzo') day.lunchPlace = '';
    if (campo === 'cena') day.dinnerPlace = '';
    this.guardarLogisticaDia(day);
    this.cdr.detectChanges();
  }

  guardarHorarioItem(item: ItineraryItemDto): void {
    if (!item.idItineraryItem) return;

    this.itineraryService.updateItemSchedule({
      idItineraryItem: item.idItineraryItem,
      idAccount: this.idAccount,
      startTime: this.formatearHoraParaBackend(item.startTime),
      endTime: this.formatearHoraParaBackend(item.endTime)
    }).subscribe({
      error: (err) => console.error('Error al guardar horario del atractivo:', err)
    });
  }

  seleccionarDia(dayNumber: number): void {
    this.activeDayNumber = dayNumber;
  }

  agregarNuevoDia(): void {
    if (!this.itinerary || !this.itinerary.idItinerary) return;

    const nuevoNumero = this.itinerary.days.length > 0
      ? Math.max(...this.itinerary.days.map(d => d.dayNumber)) + 1
      : 1;

    let nuevaFecha: string | null = null;
    if (this.startDate) {
      const [y, m, d] = this.startDate.split('-').map(Number);
      const fecha = new Date(y, m - 1, d + (nuevoNumero - 1));
      nuevaFecha = fecha.toISOString().split('T')[0];
      this.endDate = nuevaFecha;
    }

    this.itineraryService.addDay({
      idItinerary: this.itinerary.idItinerary,
      idAccount: this.idAccount,
      dayNumber: nuevoNumero,
      date: nuevaFecha
    }).subscribe({
      next: (res) => {
        const created = (res as { data?: ItineraryDayDto; value?: ItineraryDayDto })?.data
          ?? (res as { value?: ItineraryDayDto })?.value;

        if (res.isSuccess && created) {
          this.itinerary!.days.push({
            ...created,
            lodgingName: created.lodgingName || '',
            breakfastPlace: created.breakfastPlace || '',
            lunchPlace: created.lunchPlace || '',
            dinnerPlace: created.dinnerPlace || '',
            items: created.items || []
          });
          this.activeDayNumber = created.dayNumber;
          this.guardarCabecera();
        } else {
          alert(res.errorMessage || 'No se pudo añadir el día.');
        }
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al agregar día:', err)
    });
  }

  eliminarDia(dayNumber: number, event: Event): void {
    event.stopPropagation();
    if (!this.itinerary) return;

    if (this.itinerary.days.length <= 1) {
      alert('Tu itinerario debe tener al menos un día.');
      return;
    }

    const targetDay = this.itinerary.days.find(d => d.dayNumber === dayNumber);
    if (!targetDay?.idItineraryDay) return;

    if (confirm(`¿Estás seguro de eliminar el Día ${dayNumber} completo?`)) {
      this.itineraryService.deleteDay(targetDay.idItineraryDay, this.idAccount).subscribe({
        next: (res) => {
          if (res.isSuccess) {
            this.itinerary!.days = this.itinerary!.days.filter(d => d.dayNumber !== dayNumber);
            this.itinerary!.days.forEach((d, idx) => { d.dayNumber = idx + 1; });
            this.activeDayNumber = this.itinerary!.days[0].dayNumber;
          } else {
            alert(res.errorMessage || 'No se pudo eliminar el día.');
          }
          this.cdr.detectChanges();
        },
        error: (err) => console.error('Error al eliminar día:', err)
      });
    }
  }

  eliminarItem(item: ItineraryItemDto): void {
    if (!item.idItineraryItem) return;

    this.itineraryService.deleteItem(item.idItineraryItem, this.idAccount).subscribe({
      next: (res) => {
        if (res.isSuccess) {
          const day = this.activeDay;
          day.items = day.items.filter(x => x.idItineraryItem !== item.idItineraryItem);
          day.items.forEach((x, idx) => { x.itemOrder = idx + 1; });
        } else {
          alert(res.errorMessage || 'No se pudo quitar el atractivo.');
        }
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al eliminar ítem:', err)
    });
  }

  asignarHotelAlDia(nombreHotel: string): void {
    const day = this.activeDay;
    day.lodgingName = nombreHotel;
    this.guardarLogisticaDia(day);
    this.cdr.detectChanges();
  }

  asignarComida(tipo: 'desayuno' | 'almuerzo' | 'cena', nombreRestaurante: string): void {
    const day = this.activeDay;
    if (tipo === 'desayuno') day.breakfastPlace = nombreRestaurante;
    if (tipo === 'almuerzo') day.lunchPlace = nombreRestaurante;
    if (tipo === 'cena') day.dinnerPlace = nombreRestaurante;
    this.guardarLogisticaDia(day);
    this.cdr.detectChanges();
  }

  // Solo se ejecuta cuando el usuario pulsa explícitamente "Aplicar a Todos"
  aplicarHotelTodosLosDias(): void {
    const day = this.activeDay;
    if (!this.itinerary?.idItinerary) return;

    const tieneDatos = Boolean(
      (day.lodgingName && day.lodgingName.trim()) ||
      (day.breakfastPlace && day.breakfastPlace.trim()) ||
      (day.lunchPlace && day.lunchPlace.trim()) ||
      (day.dinnerPlace && day.dinnerPlace.trim())
    );

    if (!tieneDatos) {
      alert('Primero completa al menos un campo de hospedaje o comidas en este día.');
      return;
    }

    if (confirm(`¿Deseas aplicar la logística del Día ${day.dayNumber} (hospedaje y comidas) a todos los días de tu itinerario?`)) {
      const hotel = day.lodgingName || '';
      const desayuno = day.breakfastPlace || '';
      const almuerzo = day.lunchPlace || '';
      const cena = day.dinnerPlace || '';

      this.itinerary!.days.forEach(d => {
        if (d.dayNumber !== day.dayNumber) {
          d.lodgingName = hotel;
          d.breakfastPlace = desayuno;
          d.lunchPlace = almuerzo;
          d.dinnerPlace = cena;
          if (d.idItineraryDay) {
            this.itineraryService.updateDayLogistics({
              idItineraryDay: d.idItineraryDay,
              idAccount: this.idAccount,
              lodgingName: hotel,
              breakfastPlace: desayuno,
              lunchPlace: almuerzo,
              dinnerPlace: cena
            }).subscribe({
              error: (err) => console.error(`Error al sincronizar logística del Día ${d.dayNumber}:`, err)
            });
          }
        }
      });

      if (hotel.trim() !== '') {
        this.itineraryService.applyLodgingToAllDays({
          idItinerary: this.itinerary.idItinerary,
          idAccount: this.idAccount,
          lodgingName: hotel
        }).subscribe({
          error: (err) => console.error('Error al aplicar hotel a todos los días:', err)
        });
      }

      this.cdr.detectChanges();
    }
  }

  actualizarFechasDeDias(): void {
    if (this.startDate && (!this.endDate || this.endDate < this.startDate)) {
      const [y, m, d] = this.startDate.split('-').map(Number);
      const count = this.itinerary?.days.length || 1;
      const fin = new Date(y, m - 1, d + Math.max(0, count - 1));
      this.endDate = fin.toISOString().split('T')[0];
    }
    this.guardarCabecera();
  }

  sincronizarDiasPorRango(): void {
    if (!this.startDate || !this.endDate || !this.itinerary) return;

    const [yi, mi, di] = this.startDate.split('-').map(Number);
    const [yf, mf, df] = this.endDate.split('-').map(Number);
    const inicio = new Date(yi, mi - 1, di);
    const fin = new Date(yf, mf - 1, df);
    const diasTotal = Math.round((fin.getTime() - inicio.getTime()) / (1000 * 3600 * 24)) + 1;

    if (diasTotal <= 0) return;

    if (diasTotal > 15) {
      alert('El límite recomendado por viaje es de 15 días.');
      return;
    }

    this.guardarCabecera();

    if (diasTotal > this.itinerary.days.length) {
      const faltantes = diasTotal - this.itinerary.days.length;
      for (let i = 0; i < faltantes; i++) {
        this.agregarNuevoDia();
      }
    } else if (diasTotal < this.itinerary.days.length) {
      const sobrantes = this.itinerary.days.slice(diasTotal);
      for (const diaExtra of sobrantes) {
        if (diaExtra.idItineraryDay) {
          this.itineraryService.deleteDay(diaExtra.idItineraryDay, this.idAccount).subscribe();
        }
      }
      this.itinerary.days = this.itinerary.days.slice(0, diasTotal);
      if (this.activeDayNumber > diasTotal) {
        this.activeDayNumber = 1;
      }
      this.cdr.detectChanges();
    }
  }

  obtenerFechaFormateada(dayNumber: number): string {
    if (!this.startDate) return '';
    const [y, m, d] = this.startDate.split('-').map(Number);
    const fecha = new Date(y, m - 1, d + (dayNumber - 1));
    return fecha.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  get costoTotalEntradas(): number {
    const day = this.activeDay;
    if (!day || !day.items || day.items.length === 0) return 0;
    return day.items.reduce((acc, item) => acc + (item.costAdult || 0), 0);
  }

  get presupuestoTotalViaje(): number {
    if (!this.itinerary || !this.itinerary.days) return 0;
    let totalEntradas = 0;
    let totalHoteles = 0;

    this.itinerary.days.forEach(day => {
      if (day.items) {
        totalEntradas += day.items.reduce((acc, item) => acc + (item.costAdult || 0), 0);
      }
      if (day.lodgingName && day.lodgingName.trim() !== '') {
        totalHoteles += 100;
      }
    });

    const totalComidas = this.itinerary.days.length * 60;
    return totalEntradas + totalHoteles + totalComidas;
  }

  get alertaJornada(): string | null {
    const day = this.activeDay;
    if (!day || !day.items || day.items.length === 0) return null;
    if (day.items.length >= 4) {
      return 'Tienes 4 o más atractivos en un solo día. Considera repartirlos para evitar fatiga en Tingo María.';
    }
    return null;
  }

  private esSponsorCompatibleConCampo(tipoSponsor: string, campo: CampoLogistica): boolean {
    const esHotel = tipoSponsor.trim().toLowerCase() === 'hotel';
    return campo === 'hotel' ? esHotel : !esHotel;
  }

  onDragStartSponsor(sponsor: SponsorComercial, tipo: string, event: DragEvent): void {
    this.draggedSponsor = { sponsor, tipo };
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copyMove';
      try {
        event.dataTransfer.setData('text/plain', JSON.stringify({ sponsor, tipo }));
      } catch {
        // Ignorar si el navegador restringe setData
      }
    }
  }

  onDragOverCampo(campo: CampoLogistica, event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    const tipoActual = this.draggedSponsor?.tipo;
    if (tipoActual && !this.esSponsorCompatibleConCampo(tipoActual, campo)) {
      this.dragOverCampo = null;
      this.dragInvalidCampo = campo;
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'none';
      }
      return;
    }

    this.dragInvalidCampo = null;
    this.dragOverCampo = campo;
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  onDragLeaveCampo(event: DragEvent): void {
    event.stopPropagation();
    this.dragOverCampo = null;
    this.dragInvalidCampo = null;
  }

  private resolverSponsorArrastrado(event: DragEvent): { sponsor: SponsorComercial; tipo: string } | null {
    if (this.draggedSponsor) {
      return this.draggedSponsor;
    }
    try {
      const raw = event.dataTransfer?.getData('text/plain');
      if (raw) {
        const parsed = JSON.parse(raw) as { sponsor?: SponsorComercial; tipo?: string };
        if (parsed?.sponsor?.name) {
          return { sponsor: parsed.sponsor, tipo: parsed.tipo || 'Restaurante' };
        }
      }
    } catch {
      // Ignorar
    }
    return null;
  }

  onDropEnCampo(campo: CampoLogistica, event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOverCampo = null;
    this.dragInvalidCampo = null;
    this.detenerAutoScroll();

    const data = this.resolverSponsorArrastrado(event);
    if (!data) return;

    if (!this.esSponsorCompatibleConCampo(data.tipo, campo)) {
      this.draggedSponsor = null;
      this.cdr.detectChanges();
      return;
    }

    const day = this.activeDay;
    const nombre = data.sponsor.name;

    if (campo === 'hotel') day.lodgingName = nombre;
    if (campo === 'desayuno') day.breakfastPlace = nombre;
    if (campo === 'almuerzo') day.lunchPlace = nombre;
    if (campo === 'cena') day.dinnerPlace = nombre;

    this.guardarLogisticaDia(day);
    this.draggedSponsor = null;
    this.cdr.detectChanges();
  }

  onDropSponsorToLogistics(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOverCampo = null;
    this.dragInvalidCampo = null;
    this.detenerAutoScroll();

    const data = this.resolverSponsorArrastrado(event);
    if (!data) return;

    const day = this.activeDay;
    const { sponsor, tipo } = data;

    if (tipo === 'Hotel') {
      day.lodgingName = sponsor.name;
    } else if (!day.breakfastPlace) {
      day.breakfastPlace = sponsor.name;
    } else if (!day.lunchPlace) {
      day.lunchPlace = sponsor.name;
    } else if (!day.dinnerPlace) {
      day.dinnerPlace = sponsor.name;
    } else {
      day.lunchPlace = sponsor.name;
    }

    this.guardarLogisticaDia(day);
    this.draggedSponsor = null;
    this.cdr.detectChanges();
  }

  onDragStart(index: number, event: DragEvent): void {
    this.draggedItemIndex = index;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      try {
        event.dataTransfer.setData('text/plain', String(index));
      } catch {
        // Ignorar
      }
    }
  }

  onDragOver(index: number, event: DragEvent): void {
    event.preventDefault();
    this.dragOverItemIndex = index;
    if (event.clientY > 0) {
      this.ultimoClientY = event.clientY;
      this.actualizarAutoScroll();
    }
  }

  onDragLeave(): void {
    this.dragOverItemIndex = null;
  }

  onDragOverDay(dayNumber: number, event: DragEvent): void {
    event.preventDefault();
    this.dragOverDayNumber = dayNumber;
    if (event.clientY > 0) {
      this.ultimoClientY = event.clientY;
      this.actualizarAutoScroll();
    }
  }

  onDragLeaveDay(): void {
    this.dragOverDayNumber = null;
  }

  onDrop(targetIndex: number, event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOverItemIndex = null;
    this.detenerAutoScroll();

    if (this.draggedItemIndex === null || this.draggedItemIndex === targetIndex) {
      this.draggedItemIndex = null;
      return;
    }

    const day = this.activeDay;
    const movedItem = day.items.splice(this.draggedItemIndex, 1)[0];
    day.items.splice(targetIndex, 0, movedItem);
    day.items.forEach((item, idx) => { item.itemOrder = idx + 1; });

    if (day.idItineraryDay) {
      this.itineraryService.reorderItems({
        idItineraryDay: day.idItineraryDay,
        idAccount: this.idAccount,
        orderedItemIds: day.items.map(i => i.idItineraryItem)
      }).subscribe({
        error: (err) => console.error('Error al reordenar ítems:', err)
      });
    }

    this.draggedItemIndex = null;
    this.cdr.detectChanges();
  }

  onDropToDay(targetDayNumber: number, event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOverDayNumber = null;
    this.detenerAutoScroll();

    if (this.draggedItemIndex === null || !this.itinerary) {
      this.draggedItemIndex = null;
      return;
    }

    const currentDay = this.activeDay;
    const targetDay = this.itinerary.days.find(d => d.dayNumber === targetDayNumber);

    if (!targetDay || currentDay.dayNumber === targetDayNumber || !targetDay.idItineraryDay) {
      this.draggedItemIndex = null;
      return;
    }

    const movedItem = currentDay.items[this.draggedItemIndex];
    const yaExiste = targetDay.items.some(item => item.idPlace === movedItem.idPlace);

    if (yaExiste) {
      alert(`Este destino ya se encuentra registrado en el Día ${targetDayNumber}.`);
      this.draggedItemIndex = null;
      return;
    }

    this.itineraryService.addItem({
      idItineraryDay: targetDay.idItineraryDay,
      idAccount: this.idAccount,
      idPlace: movedItem.idPlace,
      startTime: this.formatearHoraParaBackend(movedItem.startTime),
      endTime: this.formatearHoraParaBackend(movedItem.endTime)
    }).subscribe({
      next: (res) => {
        const added = (res as { data?: ItineraryItemDto; value?: ItineraryItemDto })?.data
          ?? (res as { value?: ItineraryItemDto })?.value;

        if (res.isSuccess && added) {
          targetDay.items.push({
            ...added,
            imageUrl: (added.imageUrl || '').trim() || 'img/selva3.png',
            startTime: this.normalizarHoraInput(added.startTime, '09:00'),
            endTime: this.normalizarHoraInput(added.endTime, '11:30')
          });

          if (movedItem.idItineraryItem) {
            this.itineraryService.deleteItem(movedItem.idItineraryItem, this.idAccount).subscribe({
              next: () => {
                currentDay.items = currentDay.items.filter(x => x.idItineraryItem !== movedItem.idItineraryItem);
                currentDay.items.forEach((x, idx) => { x.itemOrder = idx + 1; });
                this.cdr.detectChanges();
              }
            });
          }
        }
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al mover destino al día:', err)
    });

    this.draggedItemIndex = null;
  }

  verRutaGoogleMaps(): void {
    const day = this.activeDay;
    if (!day || !day.items || day.items.length === 0) {
      alert('No hay destinos en este día para trazar una ruta.');
      return;
    }
    const baseUrl = 'https://www.google.com/maps/dir/';
    const destinosQuery = day.items.map(item => encodeURIComponent(`${item.placeTitle} Tingo María`)).join('/');
    window.open(`${baseUrl}${destinosQuery}`, '_blank');
  }

  exportarDiaActualPDF(): void {
    this.modoImpresionCompleto = false;
    this.imprimiendoDia = true;
    this.cdr.detectChanges();
    setTimeout(() => {
      window.print();
      this.imprimiendoDia = false;
      this.cdr.detectChanges();
    }, 200);
  }

  exportarItinerarioCompletoPDF(): void {
    this.modoImpresionCompleto = true;
    this.imprimiendoDia = false;
    this.cdr.detectChanges();
    setTimeout(() => {
      window.print();
      this.modoImpresionCompleto = false;
      this.cdr.detectChanges();
    }, 200);
  }

  obtenerImagenComercio(nombre?: string | null): string {
    const limpio = (nombre || '').trim().toLowerCase();
    if (!limpio) return 'img/selva3.png';

    const encontrado =
      this.hotelesDisponibles.find(h => h.name.trim().toLowerCase() === limpio) ||
      this.restaurantesDisponibles.find(r => r.name.trim().toLowerCase() === limpio);

    return (encontrado?.imageUrl || '').trim() || 'img/selva3.png';
  }

  get diasParaImprimir(): ItineraryDayDto[] {
    if (!this.itinerary?.days) return [];
    if (this.modoImpresionCompleto) {
      return this.itinerary.days;
    }
    return [this.activeDay];
  }
}
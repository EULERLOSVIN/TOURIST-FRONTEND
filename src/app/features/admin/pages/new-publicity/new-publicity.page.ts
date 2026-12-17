import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { PublicityService } from '../../services/publicity.service';
import { PlaceService } from '../../services/place.service';
import {
  BusinessCategoryLookupDto,
  RegisterBusinessRequestDto
} from '../../models/publicity.model';

type BusinessUiStatus = 'Activo' | 'Suspendido';
type BusinessScope = 'Global' | 'Por Atractivo';

interface PlaceOption {
  idPlace: number;
  name: string;
}

interface NewBusinessFormModel {
  name: string;
  shortDescription: string;
  imageBase64: string | null;
  imagePreviewUrl: string | null;
  objectUrl: string | null;
  imageFileName: string;
  address: string;
  whatsappNumber: string;
  linkGoogleMaps: string;
  ownerName: string;
  monthlyFee: number;
  startDate: string;
  endDate: string;
  idBusinessCategory: number;
  scope: BusinessScope;
  selectedPlaceIds: number[];
  uiStatus: BusinessUiStatus;
}

@Component({
  selector: 'app-new-publicity-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './new-publicity.page.html',
  styleUrls: ['./new-publicity.page.scss']
})
export class NewPublicityPage implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;

  isLoadingData: boolean = false;
  isSaving: boolean = false;
  errorMessage: string = '';

  categories: BusinessCategoryLookupDto[] = [];
  availablePlaces: PlaceOption[] = [];
  placeSearchFilter: string = '';

  formBusiness: NewBusinessFormModel = this.getEmptyForm();

  constructor(
    private readonly publicityService: PublicityService,
    private readonly placeService: PlaceService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadCategories();
    this.loadPlaces();
  }

  ngOnDestroy(): void {
    this.revokeObjectUrl();
  }

  private revokeObjectUrl(): void {
    if (this.formBusiness.objectUrl) {
      URL.revokeObjectURL(this.formBusiness.objectUrl);
      this.formBusiness.objectUrl = null;
    }
  }

  trackByCategoryId(_: number, item: BusinessCategoryLookupDto): number {
    return item.idBusinessCategory;
  }

  trackByPlaceId(_: number, item: PlaceOption): number {
    return item.idPlace;
  }

  private extractData<T>(res: unknown): T | undefined {
    const r = res as { data?: T; value?: T };
    return r?.data !== undefined ? r.data : r?.value;
  }

  private extractError(res: unknown, fallback: string): string {
    const r = res as { message?: string; error?: string; errors?: string[] };
    if (Array.isArray(r?.errors) && r.errors.length > 0) {
      return r.errors.join(', ');
    }
    return r?.error || r?.message || fallback;
  }

  private getEmptyForm(): NewBusinessFormModel {
    const today = new Date().toISOString().split('T')[0];
    const nextMonthDate = new Date();
    nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);
    const nextMonth = nextMonthDate.toISOString().split('T')[0];

    return {
      name: '',
      shortDescription: '',
      imageBase64: null,
      imagePreviewUrl: null,
      objectUrl: null,
      imageFileName: '',
      address: '',
      whatsappNumber: '',
      linkGoogleMaps: '',
      ownerName: '',
      monthlyFee: 150,
      startDate: today,
      endDate: nextMonth,
      idBusinessCategory: 0,
      scope: 'Global',
      selectedPlaceIds: [],
      uiStatus: 'Activo'
    };
  }

  blockNonNumericKeys(event: KeyboardEvent, allowDecimal: boolean): void {
    const allowedControlKeys = [
      'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'
    ];
    if (allowedControlKeys.includes(event.key)) {
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      return;
    }
    if (allowDecimal && (event.key === '.' || event.key === ',')) {
      return;
    }
    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
    }
  }

  onPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const soloDigitos = (input.value || '').replace(/\D/g, '').slice(0, 9);
    input.value = soloDigitos;
    this.formBusiness.whatsappNumber = soloDigitos;
  }

  onMonthlyFeeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const limpio = (input.value || '').replace(/[^0-9.]/g, '');
    const parsed = Number(limpio);
    const valorFinal = Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
    this.formBusiness.monthlyFee = valorFinal;
  }

  generarEnlaceMapsDesdeDatos(): void {
    const partes = [this.formBusiness.name.trim(), this.formBusiness.address.trim(), 'Tingo María']
      .filter(Boolean);
    if (partes.length === 1) {
      this.errorMessage = 'Ingresa primero el nombre del negocio o la dirección para generar el enlace de Google Maps.';
      return;
    }
    this.errorMessage = '';
    this.formBusiness.linkGoogleMaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(partes.join(', '))}`;
  }

  normalizarEnlaceMapsSiCoordenadas(): void {
    const raw = this.formBusiness.linkGoogleMaps.trim();
    if (!raw) return;
    const coordMatch = raw.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      this.formBusiness.linkGoogleMaps = `https://www.google.com/maps?q=${coordMatch[1]},${coordMatch[2]}`;
    }
  }

  loadCategories(): void {
    this.isLoadingData = true;
    this.publicityService.getCategories().subscribe({
      next: (res) => {
        this.isLoadingData = false;
        const list = this.extractData<BusinessCategoryLookupDto[]>(res);
        if (res.isSuccess && Array.isArray(list)) {
          this.categories = list;
          if (this.categories.length > 0 && !this.formBusiness.idBusinessCategory) {
            this.formBusiness.idBusinessCategory = this.categories[0].idBusinessCategory;
          }
        }
      },
      error: () => {
        this.isLoadingData = false;
        this.errorMessage = 'No se pudieron cargar las categorías de negocio.';
      }
    });
  }

  loadPlaces(): void {
    this.placeService.getPagedPlaces({ pageNumber: 1, pageSize: 100 }).subscribe({
      next: (res) => {
        const paged = this.extractData<{ items?: Array<Record<string, unknown>> }>(res);
        if (res.isSuccess && Array.isArray(paged?.items)) {
          this.availablePlaces = paged.items
            .map(p => ({
              idPlace: Number(p['idPlace'] ?? p['id'] ?? 0),
              name: String(p['title'] ?? p['name'] ?? '').trim()
            }))
            .filter(p => p.idPlace > 0 && p.name !== '');
        }
      }
    });
  }

  get filteredPlaces(): PlaceOption[] {
    const term = this.placeSearchFilter.trim().toLowerCase();
    if (!term) return this.availablePlaces;
    return this.availablePlaces.filter(p => p.name.toLowerCase().includes(term));
  }

  togglePlaceSelection(idPlace: number): void {
    const idx = this.formBusiness.selectedPlaceIds.indexOf(idPlace);
    if (idx >= 0) {
      this.formBusiness.selectedPlaceIds.splice(idx, 1);
    } else {
      this.formBusiness.selectedPlaceIds.push(idPlace);
    }
  }

  isPlaceSelected(idPlace: number): boolean {
    return this.formBusiness.selectedPlaceIds.includes(idPlace);
  }

  triggerImagePicker(): void {
    this.fileInputRef?.nativeElement.click();
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Selecciona un archivo de imagen válido (JPG, PNG, WEBP).';
      return;
    }

    this.errorMessage = '';
    this.revokeObjectUrl();

    const instantUrl = URL.createObjectURL(file);
    this.formBusiness.objectUrl = instantUrl;
    this.formBusiness.imagePreviewUrl = instantUrl;
    this.formBusiness.imageFileName = file.name;
    this.cdr.detectChanges();

    const reader = new FileReader();
    reader.onload = () => {
      this.formBusiness.imageBase64 = typeof reader.result === 'string' ? reader.result : null;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(file);
  }

  clearSelectedImage(event?: Event): void {
    event?.stopPropagation();
    this.revokeObjectUrl();
    this.formBusiness.imageBase64 = null;
    this.formBusiness.imagePreviewUrl = null;
    this.formBusiness.imageFileName = '';
    if (this.fileInputRef?.nativeElement) {
      this.fileInputRef.nativeElement.value = '';
    }
    this.cdr.detectChanges();
  }

  saveBusiness(): void {
    this.normalizarEnlaceMapsSiCoordenadas();

    const name = this.formBusiness.name.trim();
    const shortDescription = this.formBusiness.shortDescription.trim();
    const address = this.formBusiness.address.trim();
    const whatsappNumber = this.formBusiness.whatsappNumber.replace(/\D/g, '').slice(0, 9);
    const ownerName = this.formBusiness.ownerName.trim();
    const linkGoogleMaps = this.formBusiness.linkGoogleMaps.trim() || null;
    const categoryId = Number(this.formBusiness.idBusinessCategory);
    const monthlyFee = Math.max(0, Number(this.formBusiness.monthlyFee) || 0);
    const startDate = this.formBusiness.startDate;
    const endDate = this.formBusiness.endDate;
    const stateBool = this.formBusiness.uiStatus === 'Activo';
    const placeIds = this.formBusiness.scope === 'Global' ? [] : [...this.formBusiness.selectedPlaceIds];

    if (!name || !shortDescription || !address || !whatsappNumber || !ownerName || !startDate || !endDate || categoryId <= 0) {
      this.errorMessage = 'Completa todos los campos obligatorios marcados con *.';
      return;
    }

    if (whatsappNumber.length !== 9) {
      this.errorMessage = 'El número de teléfono / WhatsApp debe tener exactamente 9 dígitos.';
      return;
    }

    if (this.formBusiness.scope === 'Por Atractivo' && placeIds.length === 0) {
      this.errorMessage = 'Selecciona al menos un atractivo turístico o cambia el alcance a Global.';
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';

    const payload: RegisterBusinessRequestDto = {
      name,
      shortDescription,
      imageBase64: this.formBusiness.imageBase64,
      address,
      whatsappNumber,
      state: stateBool,
      linkGoogleMaps,
      ownerName,
      monthlyFee,
      startDate,
      endDate,
      idBusinessCategory: categoryId,
      placeIds
    };

    this.publicityService.registerBusiness(payload).subscribe({
      next: (res) => {
        this.isSaving = false;
        if (res.isSuccess) {
          this.router.navigate(['/admin/publicity']);
        } else {
          this.errorMessage = this.extractError(res, 'No se pudo registrar el patrocinador.');
        }
      },
      error: () => {
        this.isSaving = false;
        this.errorMessage = 'Error de conexión al registrar el patrocinador.';
      }
    });
  }

  cancel(): void {
    this.router.navigate(['/admin/publicity']);
  }
}
import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PublicityService } from '../../services/publicity.service';
import { PlaceService } from '../../services/place.service';
import {
  BusinessCategoryLookupDto,
  BusinessDetailsDto,
  UpdateBusinessRequestDto
} from '../../models/publicity.model';

type BusinessUiStatus = 'Activo' | 'Suspendido';
type BusinessScope = 'Global' | 'Por Atractivo';

interface PlaceOption {
  idPlace: number;
  name: string;
}

interface EditBusinessFormModel {
  idBusiness: number;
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
  selector: 'app-edit-publicity-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './edit-publicity.page.html',
  styleUrls: ['./edit-publicity.page.scss']
})
export class EditPublicityPage implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;

  isLoading: boolean = true;
  isSaving: boolean = false;
  errorMessage: string = '';

  categories: BusinessCategoryLookupDto[] = [];
  availablePlaces: PlaceOption[] = [];
  placeSearchFilter: string = '';

  formBusiness: EditBusinessFormModel = this.getEmptyForm();
  private stateBusinessFallback: BusinessDetailsDto | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly publicityService: PublicityService,
    private readonly placeService: PlaceService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {
    const navState = this.router.getCurrentNavigation()?.extras?.state as { business?: BusinessDetailsDto } | undefined;
    const histState = (typeof window !== 'undefined' ? window.history.state : null) as { business?: BusinessDetailsDto } | null;
    this.stateBusinessFallback = navState?.business ?? histState?.business ?? null;
  }

  ngOnInit(): void {
    const idParam = Number(this.route.snapshot.paramMap.get('id'));
    if (!idParam || Number.isNaN(idParam) || idParam <= 0) {
      this.errorMessage = 'Identificador de patrocinador no válido.';
      this.isLoading = false;
      this.cdr.detectChanges();
      return;
    }

    this.cargarDatosIniciales(idParam);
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
    const r = res as { message?: string; error?: string; errorMessage?: string; errors?: string[] };
    if (Array.isArray(r?.errors) && r.errors.length > 0) {
      return r.errors.join(', ');
    }
    return r?.error || r?.errorMessage || r?.message || fallback;
  }

  private toDateInputValue(rawDate?: string | null): string {
    if (!rawDate) return '';
    return rawDate.substring(0, 10);
  }

  private getEmptyForm(): EditBusinessFormModel {
    const today = new Date().toISOString().split('T')[0];
    return {
      idBusiness: 0,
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
      monthlyFee: 0,
      startDate: today,
      endDate: today,
      idBusinessCategory: 0,
      scope: 'Global',
      selectedPlaceIds: [],
      uiStatus: 'Activo'
    };
  }

  private cargarDatosIniciales(idBusiness: number): void {
    this.isLoading = true;
    this.errorMessage = '';

    const necesitaConsultarLista =
      !this.stateBusinessFallback || Number(this.stateBusinessFallback.idBusiness) !== idBusiness;

    forkJoin({
      catsRes: this.publicityService.getCategories().pipe(catchError(() => of(null))),
      placesRes: this.placeService.getPagedPlaces({ pageNumber: 1, pageSize: 100 }).pipe(catchError(() => of(null))),
      listRes: necesitaConsultarLista
        ? this.publicityService
            .getPagedBusinesses({
              searchTerm: '',
              idBusinessCategory: null,
              state: null,
              pageNumber: 1,
              pageSize: 100
            })
            .pipe(catchError(() => of(null)))
        : of(null)
    }).subscribe({
      next: ({ catsRes, placesRes, listRes }) => {
        const cats = this.extractData<BusinessCategoryLookupDto[]>(catsRes);
        if (catsRes?.isSuccess && Array.isArray(cats)) {
          this.categories = cats;
        }

        const pagedPlaces = this.extractData<{ items?: Array<Record<string, unknown>> }>(placesRes);
        if (placesRes?.isSuccess && Array.isArray(pagedPlaces?.items)) {
          this.availablePlaces = pagedPlaces.items
            .map(p => ({
              idPlace: Number(p['idPlace'] ?? p['id'] ?? 0),
              name: String(p['title'] ?? p['name'] ?? '').trim()
            }))
            .filter(p => p.idPlace > 0 && p.name !== '');
        }

        let encontrado: BusinessDetailsDto | undefined;
        if (!necesitaConsultarLista && this.stateBusinessFallback) {
          encontrado = this.stateBusinessFallback;
        } else if (listRes?.isSuccess) {
          const pagedBusinesses = this.extractData<{ items?: BusinessDetailsDto[] }>(listRes);
          encontrado = pagedBusinesses?.items?.find(b => Number(b.idBusiness) === idBusiness);
        }

        if (encontrado) {
          this.poblarFormulario(encontrado);
        } else {
          this.errorMessage = 'No se encontró la información del patrocinador seleccionado.';
        }

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.errorMessage = 'Error de conexión al cargar los datos del patrocinador.';
        this.cdr.detectChanges();
      }
    });
  }

  private poblarFormulario(b: BusinessDetailsDto): void {
    const placeIds = Array.isArray(b.linkedPlaceIds)
      ? b.linkedPlaceIds.map(Number).filter(n => !Number.isNaN(n) && n > 0)
      : [];

    const phoneDigits = String(b.whatsappNumber || '').replace(/^\+?51\s*/, '').replace(/\D/g, '').slice(0, 9);
    const imgUrl = (b.imageUrl || '').trim() || null;

    let categoryId = Number(b.idBusinessCategory || 0);
    if (!categoryId && b.categoryName && this.categories.length > 0) {
      const match = this.categories.find(c => c.name.trim().toLowerCase() === b.categoryName.trim().toLowerCase());
      if (match) categoryId = match.idBusinessCategory;
    }

    this.formBusiness = {
      idBusiness: b.idBusiness,
      name: b.name || '',
      shortDescription: b.shortDescription || '',
      imageBase64: null,
      imagePreviewUrl: imgUrl,
      objectUrl: null,
      imageFileName: imgUrl ? 'Imagen actual del negocio' : '',
      address: b.address || '',
      whatsappNumber: phoneDigits,
      linkGoogleMaps: b.linkGoogleMaps || '',
      ownerName: b.ownerName || '',
      monthlyFee: Number(b.monthlyFee) || 0,
      startDate: this.toDateInputValue(b.startDate),
      endDate: this.toDateInputValue(b.endDate),
      idBusinessCategory: categoryId,
      scope: placeIds.length > 0 ? 'Por Atractivo' : 'Global',
      selectedPlaceIds: placeIds,
      uiStatus: b.state ? 'Activo' : 'Suspendido'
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
    this.formBusiness.monthlyFee = Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
  }

  generarEnlaceMapsDesdeDatos(): void {
    const partes = [this.formBusiness.name.trim(), this.formBusiness.address.trim(), 'Tingo María']
      .filter(Boolean);
    if (partes.length === 1) {
      this.errorMessage = 'Ingresa el nombre del negocio o la dirección para generar el enlace de Google Maps.';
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

  updateBusiness(): void {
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

    const payload: UpdateBusinessRequestDto = {
      idBusiness: this.formBusiness.idBusiness,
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

    this.publicityService.updateBusiness(payload).subscribe({
      next: (res) => {
        this.isSaving = false;
        if (res.isSuccess) {
          this.router.navigate(['/admin/publicity']);
        } else {
          this.errorMessage = this.extractError(res, 'No se pudieron guardar los cambios del patrocinador.');
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.isSaving = false;
        this.errorMessage = 'Error de conexión al actualizar el patrocinador.';
        this.cdr.detectChanges();
      }
    });
  }

  cancel(): void {
    this.router.navigate(['/admin/publicity']);
  }
}
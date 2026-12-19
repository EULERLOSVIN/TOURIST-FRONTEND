import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { PlaceService } from '../../services/place.service';
import { DeleteModalComponent } from '../../components/delete-modal/delete-modal.component';
import { PlaceDetailsDto, CategoryLookupDto, PlaceFilterRequestDto } from '../../models/place.model';
import { PermissionService } from '../../../../core/services/permission.service';

@Component({
  selector: 'app-place.page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, DeleteModalComponent],
  templateUrl: './place.page.html',
  styleUrl: './place.page.scss',
})
export class PlacePage implements OnInit, OnDestroy {
  readonly permissions = inject(PermissionService);

  lugares: PlaceDetailsDto[] = [];
  categorias: CategoryLookupDto[] = [];

  estadosTuristicos = [
    { label: 'Abierto al Público', value: 'Abierto al Público' },
    { label: 'Cerrado Temporalmente', value: 'Cerrado Temporalmente' }
  ];

  filtros: PlaceFilterRequestDto = {
    searchTerm: '',
    idCategoryOfPlace: 0,
    destinationState: '',
    pageNumber: 1,
    pageSize: 6
  };

  totalItems: number = 0;
  totalPages: number = 0;
  cargando: boolean = true;

  mostrarModalEliminar: boolean = false;
  lugarSeleccionado: PlaceDetailsDto | null = null;

  private readonly buscadorSubject = new Subject<string>();
  private buscadorSub?: Subscription;
  private categoriasSub?: Subscription;
  private lugaresSub?: Subscription;
  private deleteSub?: Subscription;

  constructor(
    private readonly placeService: PlaceService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.inicializarBuscadorReactivo();
    this.cargarDatosIniciales();
  }

  private inicializarBuscadorReactivo(): void {
    this.buscadorSub = this.buscadorSubject.pipe(
      debounceTime(350),
      distinctUntilChanged()
    ).subscribe(() => {
      this.aplicarFiltros(true);
    });
  }

  onSearchInput(): void {
    this.buscadorSubject.next(this.filtros.searchTerm ?? '');
  }

  cargarDatosIniciales(): void {
    this.cargando = true;

    // 1. Categorías en paralelo (no bloquean las tarjetas)
    this.categoriasSub?.unsubscribe();
    this.categoriasSub = this.placeService.getPlacesCategories().subscribe({
      next: (res) => {
        if (res?.isSuccess) {
          this.categorias = res.value;
          this.cdr.detectChanges();
        }
      },
      error: (err) => console.error('Error al cargar categorías:', err)
    });

    // 2. Lugares primero para pintar la grilla cuanto antes
    this.obtenerLugares();
  }

  private obtenerLugares(): void {
    this.lugaresSub?.unsubscribe();
    this.lugaresSub = this.placeService.getPagedPlaces(this.filtros).subscribe({
      next: (res) => {
        this.procesarRespuestaLugares(res);
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar atractivos turísticos:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  aplicarFiltros(reiniciarPagina: boolean = false): void {
    if (reiniciarPagina) {
      this.filtros.pageNumber = 1;
    }
    this.obtenerLugares();
  }

  private typeofEstado(estado: string): string {
    return estado === 'Abierto al Público' ? 'publicado' : 'borrador';
  }

  private procesarRespuestaLugares(res: any): void {
    if (res?.isSuccess && res.value) {
      this.lugares = res.value.items;
      this.totalItems = res.value.totalItems;
      this.totalPages = res.value.totalPages;
    }
  }

  abrirModalEliminar(lugar: PlaceDetailsDto): void {
    if (!this.permissions.can('delete_places')) return;
    this.lugarSeleccionado = lugar;
    this.mostrarModalEliminar = true;
  }

  ejecutarEliminacion(): void {
    if (!this.permissions.can('delete_places')) {
      this.cerrarModal();
      return;
    }

    if (this.lugarSeleccionado) {
      this.deleteSub?.unsubscribe();
      this.deleteSub = this.placeService.deletePlace(this.lugarSeleccionado.idPlace).subscribe({
        next: (res) => {
          if (res?.isSuccess) {
            this.aplicarFiltros();
          } else {
            alert(`No se pudo eliminar: ${res?.errorMessage ?? 'Error desconocido'}`);
          }
          this.cerrarModal();
        },
        error: (err) => {
          console.error('Error físico en la petición de borrado:', err);
          this.cerrarModal();
        }
      });
    }
  }

  cerrarModal(): void {
    this.mostrarModalEliminar = false;
    this.lugarSeleccionado = null;
    this.cdr.detectChanges();
  }

  cambiarPagina(nuevaPagina: number): void {
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPages) {
      this.filtros.pageNumber = nuevaPagina;
      this.aplicarFiltros();
    }
  }

  ngOnDestroy(): void {
    this.buscadorSub?.unsubscribe();
    this.categoriasSub?.unsubscribe();
    this.lugaresSub?.unsubscribe();
    this.deleteSub?.unsubscribe();
    this.buscadorSubject.complete();
  }
}
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { applyApiErrorToForm } from "@/components/crud/applyApiErrorToForm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { usePricingVisibility } from "@/hooks/usePricingVisibility";
import { previewVariantSku } from "@/lib/sku";
import { AttributesFieldArray } from "./components/AttributesFieldArray";
import type { ProductStatus, Variant } from "./products.types";
import { useVariantMutations } from "./useVariantMutations";
import {
  attributesToPairs,
  pairsToAttributes,
  variantDefaultValues,
  variantFormSchema,
} from "./variants.schema";
import type { VariantFormValues } from "./variants.schema";

interface VariantFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productStatus: ProductStatus;
  // Para mostrar el SKU que se generará (el backend es quien lo asigna).
  productSku?: string;
  variant: Variant | null; // null = modo crear
  // Precarga el campo PVP (viene de "Usar este PVP" en la calculadora de
  // precios) SIN guardar nada por sí sola: el usuario sigue teniendo que
  // tocar "Guardar" acá abajo, como cualquier otro cambio de este formulario.
  retailPriceOverride?: number;
  wholesalePriceOverride?: number;
}

function toFormValues(variant: Variant | null, retailPriceOverride?: number): VariantFormValues {
  if (!variant) return { ...variantDefaultValues, ...(retailPriceOverride !== undefined && { retailPrice: retailPriceOverride }) };
  return {
    attributePairs: attributesToPairs(variant.attributes),
    barcode: variant.barcode ?? "",
    kestoreCode: variant.kestoreCode ?? "",
    minStock: variant.minStock ?? undefined,
    weightKg: variant.weightKg ? Number(variant.weightKg) : undefined,
    maxStackUnits: variant.maxStackUnits ?? 1,
    unitsPerCarton: variant.unitsPerCarton ?? undefined,
    dimensionsCm: variant.dimensionsCm ?? "",
    description: variant.description ?? "",
    costPriceUSD: variant.costPriceUSD ? Number(variant.costPriceUSD) : undefined,
    wholesalePrice: variant.wholesalePrice ? Number(variant.wholesalePrice) : undefined,
    wholesaleDiscountPct: variant.wholesaleDiscountPct ? Number(variant.wholesaleDiscountPct) : undefined,
    // El override de la calculadora gana sobre el PVP guardado: es justo lo
    // que el usuario acaba de pedir usar. Sigue sin persistirse hasta "Guardar".
    retailPrice: retailPriceOverride ?? (variant.retailPrice ? Number(variant.retailPrice) : undefined),
    retailDiscountPct: variant.retailDiscountPct ? Number(variant.retailDiscountPct) : undefined,
    force: false,
  };
}

export function VariantFormDialog({
  open,
  onOpenChange,
  productId,
  productStatus,
  productSku,
  variant,
  retailPriceOverride,
  wholesalePriceOverride,
}: VariantFormDialogProps) {
  const isEdit = variant !== null;
  const canSeePricing = usePricingVisibility();
  const realCost = variant?.weightedAverageCost == null ? null : Number(variant.weightedAverageCost);
  const { createMutation, updateMutation } = useVariantMutations(productId);

  const form = useForm<VariantFormValues>({
    resolver: zodResolver(variantFormSchema) as Resolver<VariantFormValues>,
    defaultValues: variantDefaultValues,
  });

  useEffect(() => {
    if (!open) return;
    form.reset({ ...toFormValues(variant, retailPriceOverride), ...(wholesalePriceOverride !== undefined && { wholesalePrice: wholesalePriceOverride }) });
  }, [open, variant, retailPriceOverride, wholesalePriceOverride]);

  const watchedPairs = form.watch("attributePairs");
  const skuPreview = productSku
    ? previewVariantSku(productSku, (watchedPairs ?? []).map((p) => p.value ?? ""))
    : (variant?.sku ?? null);

  function handleSubmit(values: VariantFormValues) {
    const attributes = pairsToAttributes(values.attributePairs);

    const payload = isEdit
      ? {
          attributes,
          barcode: values.barcode || null,
          kestoreCode: values.kestoreCode || null,
          minStock: values.minStock ?? null,
          weightKg: values.weightKg ?? null,
          maxStackUnits: values.maxStackUnits ?? 1,
          unitsPerCarton: values.unitsPerCarton ?? null,
          dimensionsCm: values.dimensionsCm || null,
          description: values.description?.trim() || null,
          ...(retailPriceOverride !== undefined && { retailPrice: values.retailPrice }),
          // Solo si se tocó (guardar otros datos no reescribe precios) y solo
          // quien ve precios: el backend rechaza el campo para OPERATOR.
          ...((wholesalePriceOverride !== undefined || (canSeePricing && form.formState.dirtyFields.wholesalePrice))
            && { wholesalePrice: values.wholesalePrice ?? null }),
        }
      : {
          attributes,
          barcode: values.barcode || undefined,
          kestoreCode: values.kestoreCode || undefined,
          minStock: values.minStock,
          weightKg: values.weightKg,
          maxStackUnits: values.maxStackUnits ?? 1,
          unitsPerCarton: values.unitsPerCarton,
          dimensionsCm: values.dimensionsCm || undefined,
          description: values.description?.trim() || undefined,
          ...(canSeePricing && values.wholesalePrice !== undefined && { wholesalePrice: values.wholesalePrice }),
          force: values.force,
        };

    const action = isEdit
      ? updateMutation.mutateAsync({ id: variant.id, values: payload })
      : createMutation.mutateAsync(payload);

    action.then(() => onOpenChange(false)).catch((error: unknown) => applyApiErrorToForm(error, form));
  }

  const isPending = isEdit ? updateMutation.isPending : createMutation.isPending;
  // `force` solo tiene sentido al CREAR una variante para un producto ya
  // DISCONTINUED (updateVariantSchema del backend ni siquiera tiene este
  // campo — editar una variante existente nunca lo necesita).
  const showForceToggle = !isEdit && productStatus === "DISCONTINUED";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar variante" : "Nueva variante"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="grid gap-4">
            <AttributesFieldArray control={form.control} errors={form.formState.errors} />

            {/* SKU automático: SKU del producto + atributos abreviados (máx. 6 letras c/u). */}
            <div className="grid gap-1">
              <span className="text-sm font-medium">SKU</span>
              <p className="flex min-h-9 items-center break-all rounded-md border bg-muted/50 px-3 py-1.5 font-mono text-sm">
                {skuPreview ?? "—"}
              </p>
              <p className="text-xs text-muted-foreground">
                {isEdit && skuPreview !== variant.sku
                  ? "Si la variante ya tuvo movimientos de inventario, conserva su SKU actual."
                  : "Se genera automáticamente con el SKU del producto y los atributos."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="barcode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Código de barras</FormLabel>
                    <FormControl>
                      <Input placeholder="Opcional" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="kestoreCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Código en Kestore</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: PERKE111" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="minStock"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stock mínimo</FormLabel>
                    <FormControl>
                      <Input placeholder="Opcional" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="weightKg"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Peso (kg)</FormLabel>
                    <FormControl>
                      <Input placeholder="Opcional" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dimensionsCm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dimensiones (cm)</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: 20x15x10" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descripción de esta variante</FormLabel>
                  <FormControl>
                    <Textarea rows={5} placeholder="Opcional" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormDescription>
                    Úsala cuando esta variante es un modelo con características propias. Si queda vacía, Kestore muestra la descripción del producto.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField control={form.control} name="maxStackUnits" render={({ field }) => <FormItem><FormLabel>Máximo de unidades por pila (incluye la base)</FormLabel><FormControl><Input type="number" min={1} max={1000} step={1} {...field} value={field.value ?? 1} /></FormControl><p className="text-xs text-muted-foreground">1 = no apilable. Dimensiones del empaque por unidad: largo × ancho × alto.</p><FormMessage /></FormItem>} />

            <FormField control={form.control} name="unitsPerCarton" render={({ field }) => <FormItem><FormLabel>Unidades por caja master</FormLabel><FormControl><Input type="number" min={1} step={1} placeholder="Opcional" {...field} value={field.value ?? ""} /></FormControl><p className="text-xs text-muted-foreground">Cuántas unidades trae el cartón del proveedor. Es el factor del GTIN-14.</p><FormMessage /></FormItem>} />

            {canSeePricing ? (
              <section className="space-y-3 rounded-md border p-3">
                <p className="font-medium">Costo de importación (USD)</p>
                <p className="text-sm text-muted-foreground">
                  La importación registra el costo. En cada despacho ingresa el porcentaje de ganancia
                  negociado sobre el costo real, tanto para mayoristas como para clientes finales.
                </p>
                {realCost === null ? (
                  <p className="text-sm">Pendiente de recibir una importación con costo y CBM.</p>
                ) : null}
                <div>
                  <div className="text-sm"><p>Costo real promedio ponderado (USD)</p><p className="font-medium">{realCost != null ? '$' + realCost.toFixed(2) : "Pendiente de importación"}</p></div>
                </div>
                <FormField
                  control={form.control}
                  name="wholesalePrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Precio mayorista / para Kestore (USD, sin IVA)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} step="any" placeholder="Opcional" {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormDescription>
                        Es el precio al que WM le vende a Kestore. Si el producto se publica en Kestore, el cambio llega en unos segundos.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </section>
            ) : null}

            {showForceToggle ? (
              <FormField
                control={form.control}
                name="force"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 rounded-md border p-3">
                    <FormControl>
                      <input
                        type="checkbox"
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                        className="size-4"
                      />
                    </FormControl>
                    <div className="grid gap-0.5 leading-none">
                      <FormLabel className="font-normal">
                        Crear igual (el producto está descontinuado)
                      </FormLabel>
                      <FormDescription>
                        Ej: estás reactivando esta línea con una variante nueva.
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Guardando..." : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

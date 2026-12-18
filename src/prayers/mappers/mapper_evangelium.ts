import {
    EvangeliumSchemaOutput,
    LecturesSchema,
    SingleLectureSchema,
    SingleLectureSchemaOutput
} from "@/prayer-manager-interface.ts";
import type {FindText} from "@/prayers/mappers/findText";
import {LecturesType} from "@/prayers/types.ts";

// Output keeps the entry's order (rows are sorted by type), so evangelium_lectiones[0] is still the
// GOSPEL / CELEBRATION_GOSPEL it always was; the Christmas extras only come after it.
const GOSPEL_TYPES: LecturesType[] = [
    LecturesType.GOSPEL,
    LecturesType.CELEBRATION_GOSPEL,
    LecturesType.DAWN_GOSPEL,
    LecturesType.VIGIL_GOSPEL,
    LecturesType.VIGIL_SHORT_GOSPEL,
    LecturesType.CELEBRATION_SHORT_GOSPEL,
];

export function mapper_evangelium(items: LecturesSchema[], findText: FindText): EvangeliumSchemaOutput {

    const item = items[0];

    const evangeliums: SingleLectureSchemaOutput[] = []
    item?.lecturas.forEach((lectura:SingleLectureSchema) => {
        if(GOSPEL_TYPES.includes(lectura.type as LecturesType)){
            evangeliums.push({
                ref: findText('lecturas_referencia', lectura.ref),
                texto: findText('lecturas_texto', lectura.texto),
                type: lectura.type
            });
        }
    })
    return {
        id: item.id,
        cycle: item.cycle,
        evangelium_lectiones: evangeliums
    };

}
import { asAdmin } from '@/catalog/http';
import { startUpload } from '@/catalog/upload';

/** Diz ao navegador para onde enviar o arquivo de um capítulo. */
export const POST = (request: Request) => asAdmin(request, startUpload);

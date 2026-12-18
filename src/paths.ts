// Categories with their own address instead of /category/<id>. Keep in step with CATEGORY_PATHS in public/_seo.php.
export const EMPLOYEES_CATEGORY = 'christmas-employees';
export const EMPLOYEES_PATH = '/podaraci-za-sluzhiteli';

export const categoryPath = (id: string) => (id === EMPLOYEES_CATEGORY ? EMPLOYEES_PATH : `/category/${id}`);

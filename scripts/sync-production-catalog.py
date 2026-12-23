from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import uuid

PROJECT = "zenemlznggnugmjvkfbh"
ORG = "7e80b22f-b06a-4025-937a-5f9d62d78733"
LOCAL = "http://127.0.0.1:55321"
CONTAINER = "supabase_db_katsumoto-origin"
TABLES = ["branches", "managed_category_families", "managed_category_groups",
          "managed_categories", "machine_models", "products", "product_machines",
          "price_tiers", "branch_stock"]

def run(args, **kwargs):
    return subprocess.run(args, check=True, capture_output=True, **kwargs)

def query():
    parts = []
    for table in TABLES:
        if table in ("product_machines", "price_tiers", "branch_stock"):
            source = f"public.{table} t JOIN public.products p ON p.id=t.product_id WHERE p.organization_id='{ORG}'"
        else:
            source = f"public.{table} t WHERE t.organization_id='{ORG}'"
        parts.extend([f"'{table}'", f"coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM {source}), '[]'::jsonb)"])
    return "SELECT jsonb_build_object(" + ",".join(parts) + ") AS catalog"

def local_sql(sql, validate=False):
    args = ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres",
            "-v", "ON_ERROR_STOP=1", "--single-transaction", "-f", "-"]
    result = subprocess.run(args, input=sql.encode("utf-8"), capture_output=True)
    if result.returncode:
        raise RuntimeError("La transacción local falló: " + result.stderr.decode("utf-8", errors="replace")[-1500:])
    return result.stdout

def sql_for(data):
    statements = []
    for table in TABLES:
        rows = data[table]
        if not rows:
            continue
        columns = list(rows[0])
        if any(not col.replace("_", "").isalnum() for col in columns):
            raise RuntimeError("Columna inesperada")
        cols = ",".join('"' + col + '"' for col in columns)
        updates = ",".join('"' + col + '"=EXCLUDED."' + col + '"' for col in columns if col != "id")
        tag = "$q" + uuid.uuid4().hex + "$"
        payload = json.dumps(rows, ensure_ascii=False)
        source = f"jsonb_populate_recordset(NULL::public.{table}, {tag}{payload}{tag}::jsonb)"
        assignments = ",".join('"' + col + '"=r."' + col + '"' for col in columns if col != "id")
        selected = ",".join('r."' + col + '"' for col in columns)
        statements.append(f"UPDATE public.{table} AS t SET {assignments} FROM {source} AS r WHERE t.id=r.id;")
        statements.append(f"INSERT INTO public.{table} ({cols}) SELECT {selected} FROM {source} AS r WHERE NOT EXISTS (SELECT 1 FROM public.{table} t WHERE t.id=r.id);")

    return "\n".join(statements)

def align_local_ids(data):
    local = json.loads(run(["docker", "exec", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-At", "-c", query() + ";"], text=True, encoding="utf-8").stdout)
    reserved_sql = "SELECT coalesce(jsonb_agg(barcode),'[]'::jsonb) FROM public.product_barcode_reservations WHERE organization_id='" + ORG + "';"
    reserved = set(json.loads(run(["docker", "exec", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-At", "-c", reserved_sql], text=True, encoding="utf-8").stdout))
    branch_map = {}
    for row in data["branches"]:
        match = next((x for x in local["branches"] if x["id"] == row["id"] or x["code"] == row["code"]), None)
        if match:
            branch_map[row["id"]] = match["id"]
            row["id"] = match["id"]
    for row in data["branches"]:
        row["stock_source_branch_id"] = branch_map.get(row.get("stock_source_branch_id"), row.get("stock_source_branch_id"))
    product_map = {}
    adjusted = 0
    for row in data["products"]:
        match = next((x for x in local["products"] if x["id"] == row["id"] or x["sku"] == row["sku"]), None)
        old_id = row["id"]
        if match:
            row["id"] = match["id"]
            if row.get("barcode") != match.get("barcode"):
                row["barcode"] = match.get("barcode")
                adjusted += 1
        elif row.get("barcode") in reserved:
            row["barcode"] = ""
            adjusted += 1
        product_map[old_id] = row["id"]
    for table, keys in (("product_machines", ("product_id", "machine_model_id")), ("price_tiers", ("product_id", "min_quantity")), ("branch_stock", ("branch_id", "product_id"))):
        for row in data[table]:
            row["product_id"] = product_map.get(row["product_id"], row["product_id"])
            if table == "branch_stock":
                row["branch_id"] = branch_map.get(row["branch_id"], row["branch_id"])
            match = next((x for x in local[table] if all(x.get(k) == row.get(k) for k in keys)), None)
            if match:
                row["id"] = match["id"]
    print("Códigos conservados o reasignados localmente por reservas:", adjusted)

def classify_legacy(data):
    pending = [p for p in data["products"] if not p.get("category_id")]
    if not pending:
        return
    def stable(value):
        return str(uuid.uuid5(uuid.NAMESPACE_URL, "katsumoto-local-production/" + value))
    family_id, group_id = stable("family"), stable("group")
    family = dict(data["managed_category_families"][0])
    family.update(id=family_id, key="dev_production_pending", label="Sin clasificar (producción)", sort_order=999, is_active=True)
    group = dict(data["managed_category_groups"][0])
    group.update(id=group_id, family_id=family_id, key="dev_production_pending_group", label="Importación local", sort_order=999, is_active=True)
    data["managed_category_families"].append(family)
    data["managed_category_groups"].append(group)
    categories = {}
    for product in pending:
        name = (product.get("category") or "Por clasificar").strip() or "Por clasificar"
        key = name.casefold()
        if key not in categories:
            category = dict(data["managed_categories"][0])
            category.update(id=stable("category/" + key), group_id=group_id, name=name, image_url=None, sort_order=999, is_active=True)
            categories[key] = category
            data["managed_categories"].append(category)
        product.update(category_id=categories[key]["id"], category_group=group["key"], category=categories[key]["name"])
    print("Productos sin categoría en producción:", len(pending), "(clasificación provisional solo local)")

def main():
    npx = shutil.which("npx")
    remote = run([npx, "supabase", "db", "query", "--remote=" + PROJECT, "--read-only",
                  "--output-format", "json", query()], text=True, encoding="utf-8")
    data = json.loads(remote.stdout)["rows"][0]["catalog"]
    print("Filas de producción:", {t: len(data[t]) for t in TABLES})
    align_local_ids(data)
    classify_legacy(data)
    local_sql(sql_for(data) + "\nROLLBACK;")
    if "--apply" not in sys.argv:
        print("Simulación correcta. Usa --apply para copiar catálogo e imágenes a desarrollo.")
        return
    backup_dir = Path(".local-backups")
    backup_dir.mkdir(exist_ok=True)
    backup = backup_dir / ("catalog-before-sync-" + uuid.uuid4().hex + ".sql")
    dump_args = ["docker", "exec", CONTAINER, "pg_dump", "-U", "postgres", "-d", "postgres", "--data-only"]
    dump_args += ["--table=public." + t for t in TABLES]
    backup.write_bytes(run(dump_args).stdout)
    status = run([npx, "supabase", "status", "--output", "json"], text=True, encoding="utf-8")
    settings = json.loads(status.stdout)
    key = settings.get("SERVICE_ROLE_KEY") or settings.get("service_role_key")
    if not key:
        raise RuntimeError("No se encontró la clave de la instancia local")
    copied = {}
    def mirror(url):
        if not url or url in copied:
            return copied.get(url, url)
        parsed = urlparse(url)
        if parsed.scheme != "https" or parsed.hostname != PROJECT + ".supabase.co" or not parsed.path.startswith("/storage/v1/object/public/"):
            return url
        with urlopen(url, timeout=30) as response:
            content = response.read()
            mime = response.headers.get_content_type()
        ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}.get(mime)
        if not ext:
            raise RuntimeError("Formato de imagen no reconocido")
        path = "production-mirror/" + hashlib.sha256(url.encode()).hexdigest() + "." + ext
        request = Request(LOCAL + "/storage/v1/object/product-images/" + path, data=content, method="POST",
                          headers={"apikey": key, "Authorization": "Bearer " + key, "Content-Type": mime, "x-upsert": "true"})
        with urlopen(request, timeout=30):
            pass
        copied[url] = LOCAL + "/storage/v1/object/public/product-images/" + path
        return copied[url]
    for table in ("managed_categories", "machine_models", "products"):
        for row in data[table]:
            if row.get("image_url"):
                row["image_url"] = mirror(row["image_url"])
            if row.get("image_urls"):
                row["image_urls"] = [mirror(url) for url in row["image_urls"]]
    local_sql(sql_for(data))
    run(["docker", "exec", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-c", "NOTIFY pgrst, 'reload schema';"])
    print("Catálogo sincronizado. Imágenes copiadas:", len(copied), "Respaldo:", backup)

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("Sincronización detenida:", exc, file=sys.stderr)
        sys.exit(1)

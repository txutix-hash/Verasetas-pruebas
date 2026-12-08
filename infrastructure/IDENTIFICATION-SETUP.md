# Reconocimiento visual de setas — instalación pendiente

La aplicación está alojada en GitHub Pages (sitio estático). **No puede guardar una clave de un proveedor de IA en el navegador**. La identificación necesita un servicio intermediario (Cloudflare Worker u otra función protegida) y un proveedor de análisis visual de hongos.

## Ya implementado en la rama
- Formulario sencillo en Setales: subir imágenes, seleccionar vistas del mismo ejemplar y pulsar «Identificar especie».
- Recuperación de coordenadas **guardadas en ese setal**, no de la ubicación actual.
- Solicitud voluntaria al servicio externo con consentimiento explícito para imágenes y coordenadas.
- Respuesta provisional con especies candidatas; nunca certificado de comestibilidad.
- `mushroom-identification-worker.mjs`: ejemplo de intermediario en Cloudflare, mantiene la clave del proveedor fuera del navegador.

## Para activar realmente el reconocimiento
1. Elegir un proveedor especializado y comprobar su contrato y documentación actuales: precios, condiciones de tratamiento de imágenes, autenticación, ruta HTTPS y formato de entrada/salida. **El Worker es un punto de partida, no una integración validada con el proveedor.**
2. Configurar el secreto `MUSHROOM_API_KEY` en la infraestructura, nunca en GitHub ni en el HTML.
3. El endpoint oficial de Mushroom.id ya está fijado en el Worker (`https://mushroom.kindwise.com/api/v1/identification`). Configurar `QUOTA` como binding KV de Cloudflare Workers.
4. Implementar un límite de gasto real y control antiabuso antes de desplegar para uso público. El ejemplo usa KV para cuotas aproximadas, **no es transaccional**; para gastos reales deben usarse Durable Objects o un limitador atómico y un presupuesto en el proveedor. CORS por sí solo no autentica clientes.
5. Desplegar el Worker y registrar su URL HTTPS en los ajustes de VeraSetas. Probar primero con fotografías de test y revisar calidad en Safari/iPad.
6. Confirmar autorización para compartir fotografías y coordenadas, comprobar reglas de privacidad y política de eliminación del proveedor.

### Contrato esperado por VeraSetas
POST JSON:
```json
{"images":["<jpeg base64 sin prefijo>"],"latitude":40.0,"longitude":-5.0,"language":"es"}
```
Respuesta:
```json
{"suggestions":[{"name":"Amanita sp.","probability":0.65}]}
```
Los ejemplos son **solo formato**; no representan una identificación ni precisión estimada.

## Seguridad micológica
Una sugerencia automática puede confundir especies mortales con comestibles. No usar para decidir consumo; indicar incertidumbre, confusiones y necesidad de revisión humana experta.

## Activación sin ajustes en el iPad

Tras desplegar un servicio HTTPS seguro, actualizar `identification-config.json` con `enabled: true` y `endpoint` igual a la URL pública del intermediario. No incluir ninguna clave privada en este JSON: el fichero es público. VeraSetas lo leerá al abrir el panel de Setales. Si el servicio no está configurado, la opción automática continuará deshabilitada y seguirá disponible Champignouf.

## Comportamiento por seta

Cada grupo del setal obtiene su propio resultado (`spotId::groupId`) para que una identificación de Seta 1 no aparezca en Seta 2. La solicitud envía solo las fotos que el usuario marca en el grupo activo (máximo cinco) y las coordenadas del setal, con aceptación explícita. Los resultados son candidatos y no se usan para certificar comestibilidad.

## Limitación actual

No hay conexión real ni despliegue de Cloudflare Worker ni clave del proveedor configurados en este repositorio. Activar el JSON antes de configurar un intermediario seguro produciría fallos en vez de identificaciones. El Worker es un ejemplo sujeto a validación con documentación vigente de Mushroom.id y pruebas de coste y seguridad antes de publicarlo.

## Paso de activación que requiere el titular de la cuenta

1. Crear la cuenta de API en https://admin.kindwise.com/signup y elegir **Mushroom.id** (no la demo ni Plant.id). El proveedor indica créditos de prueba y cobra/consume créditos por identificación; revisar precios y condiciones vigentes.
2. Generar la API key privada de Mushroom.id en su panel. **No pegarla en GitHub ni en un chat.** Se guarda exclusivamente como secreto `MUSHROOM_API_KEY` del servidor privado.
3. Implementar control de acceso y presupuesto real antes de exponer el Worker. La cuota KV actual NO es una garantía contra uso malicioso, porque KV no es atómico. La comparación de `Origin` tampoco constituye autenticación. No desplegar públicamente hasta resolverlo.
4. Desplegar servidor, probar llamadas y conectar su dirección al fichero público `identification-config.json`; solo entonces poner `enabled:true`.

La integración no se activa con la simple creación de una clave; hace falta el servidor protegido.

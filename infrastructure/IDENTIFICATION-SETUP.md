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
3. Configurar `MUSHROOM_API_URL` con el endpoint válido y `QUOTA` como binding KV de Cloudflare Workers.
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

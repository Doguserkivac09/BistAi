/**
 * Next sunucusu `globalThis.AsyncLocalStorage`'ı kendisi kurar; birim testte gerçek `unstable_cache`
 * kodunu çalıştırabilmek için aynısı burada yapılır. Test dosyasında İLK import olmalı
 * (Next'in depolama modülleri yüklenirken bu değeri okur).
 */
import { AsyncLocalStorage } from 'node:async_hooks'

const g = globalThis as unknown as { AsyncLocalStorage?: typeof AsyncLocalStorage }
g.AsyncLocalStorage ??= AsyncLocalStorage

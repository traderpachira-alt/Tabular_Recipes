/** fetch; geçici ağ hatalarında (bağlantı koptu, zaman aşımı) artan beklemeyle yeniden dener */
export async function fetchRetry(url, init, attempts = 4) {
  for (let i = 1; ; i++) {
    try {
      return await fetch(url, init)
    } catch (e) {
      if (i >= attempts) throw e
      console.log(`Ağ hatası (${e.cause?.code ?? e.message}), ${i * 3} sn sonra yeniden deneniyor…`)
      await new Promise((ok) => setTimeout(ok, i * 3000))
    }
  }
}

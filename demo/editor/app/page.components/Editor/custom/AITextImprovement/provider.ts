// The demo has no provider. An integrating app can opt in before mounting.
type WritingProvider = (request: RequestInit) => Promise<Response>
let provider: WritingProvider | undefined
export function configureWritingProvider(handler?: WritingProvider){provider=handler}
export function hasWritingProvider(){return Boolean(provider)}
export function requestWritingHelp(request:RequestInit){
 if(!provider)throw new Error('No writing provider configured')
 return provider(request)
}

import { useState } from 'preact/hooks'
import { TROUBLE, type Trouble, useCode } from './copy.ts'

const JOIN = {
  joined:
    'This device now has the copy. Its Profile is used here. Your list and Letters from here are in it too.',
  typo: 'This is not a Vault Code. It has 26 letters and digits. Check each one.',
  none: 'No copy has this code. Check each letter.',
  offline: 'No network. Try again when you are online.',
  failed: 'The server did not answer. Try again.',
}

/** Write the Vault Code of another device, on the page You and on the page Connect. */
export function JoinForm({ onSaid }: { onSaid: (said: string) => void }) {
  const [typed, type] = useState('')

  const join = async (event: Event) => {
    event.preventDefault()
    onSaid('Looking for the copy.')
    const result = await useCode(typed)
    onSaid(result in JOIN ? JOIN[result as keyof typeof JOIN] : TROUBLE[result as Trouble])
    if (result === 'joined') type('')
  }

  return (
    <form class="stack" onSubmit={join}>
      <label class="field">
        <span>Or write the Vault Code from your other device</span>
        {/* No `name`: the code must never become a part of an address. */}
        <input
          value={typed}
          maxLength={60}
          autocomplete="off"
          autocapitalize="characters"
          spellcheck={false}
          onInput={event => type(event.currentTarget.value)}
        />
      </label>
      <button type="submit" class="button">
        Use this code
      </button>
    </form>
  )
}

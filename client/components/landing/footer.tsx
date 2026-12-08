import DoodleCrewFooter from '@/components/ui/doodle-crew-footer'
import { geist, instrumentSerif } from '@/lib/fonts'

export function Footer() {
  return (
    <DoodleCrewFooter
      wordmark="HOUSEIWANT"
      brand="HOUSEIWANT"
      preset="houseiwant"
      palette={{ background: '#ffffff', ink: '#0c0d0f', accent: '#62B2FE' }}
      fontFamily={geist.style.fontFamily}
      serifFamily={instrumentSerif.style.fontFamily}
      copyright={`© ${new Date().getFullYear()} HOUSEIWANT. Equal housing opportunity.`}
      height="720px"
      className="border-t border-border"
    />
  )
}

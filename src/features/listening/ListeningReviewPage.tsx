import { useParams } from '@tanstack/react-router'
import { ReviewView } from '@/features/review/ReviewView'

export function ListeningReviewPage() {
  const { testId, attemptId } = useParams({ from: '/listening/$testId/review/$attemptId' })
  return <ReviewView subject="listening" testId={testId} attemptId={attemptId} />
}

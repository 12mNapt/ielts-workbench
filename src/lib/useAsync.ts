import { useEffect, useState } from 'react'

export interface AsyncState<T> {
  data: T | undefined
  loading: boolean
  error: unknown
}

/** 极简数据加载 hook：够用、无依赖，换 TanStack Query 时只改这一处 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ data: undefined, loading: true, error: undefined })

  useEffect(() => {
    let alive = true
    setState({ data: undefined, loading: true, error: undefined })

    loader()
      .then((data) => {
        if (alive) setState({ data, loading: false, error: undefined })
      })
      .catch((error) => {
        if (alive) setState({ data: undefined, loading: false, error })
      })

    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}

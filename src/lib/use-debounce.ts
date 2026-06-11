import { useEffect, useState } from "react";

/**
 * 防抖 Hook — 在输入停顿指定时间后才更新值
 * 用于搜索框，避免每次按键都发起 API 请求
 */
export function useDebounce<T>(value: T, delay: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

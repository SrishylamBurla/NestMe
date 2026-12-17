import { useGetMeQuery } from "@/store/services/authApi";

export function useAuth() {
  const { data, isLoading, isFetching, isError, refetch } = useGetMeQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });

  return {
    user: isError ? null : data?.user || null,
    isLoading: isLoading || isFetching,
    isError,
    refetch,
  };
}
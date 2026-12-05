import BucketManager from "@/components/features/admin/tabs/BucketManager";

export default function BucketPage() {
    return (
        <div className="h-full flex flex-col">
            <div className="max-w-[1440px] mx-auto w-full flex flex-col flex-1 px-6 sm:px-10 md:px-14 lg:px-20 xl:px-24 py-6 md:py-8">
                <div className="flex-1 overflow-hidden">
                    <BucketManager mode="manage" />
                </div>
            </div>
        </div>
    );
}

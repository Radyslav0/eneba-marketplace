<?php

namespace App\Enum;

enum ProductType: string
{
    case Game = 'game';
    case GiftCard = 'gift_card';
    case Software = 'software';
}
